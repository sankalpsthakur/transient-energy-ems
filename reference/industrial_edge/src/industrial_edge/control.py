"""Local-only command orchestration with mirrored and PLC-side interlock checks."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Protocol

from .contracts import (
    AuditEvent,
    CommandAck,
    CommandDecision,
    CommandRequest,
    CommandState,
    InterlockSnapshot,
    SopDefinition,
    SystemMode,
)


class ControlAdapter(Protocol):
    simulation_only: bool

    def prepare(self, request: CommandRequest, interlocks: InterlockSnapshot) -> bool: ...

    def commit(self, request: CommandRequest) -> float: ...

    def readback(self, request: CommandRequest) -> float: ...


@dataclass(slots=True)
class AuditJournal:
    events: list[AuditEvent] = field(default_factory=list)

    def append(self, request_id: str, state: CommandState, detail: str, now: datetime) -> None:
        self.events.append(AuditEvent(request_id, state, detail, now))

    def for_request(self, request_id: str) -> tuple[AuditEvent, ...]:
        return tuple(event for event in self.events if event.request_id == request_id)


@dataclass(slots=True)
class SafetyKernel:
    max_snapshot_age: timedelta = timedelta(seconds=5)
    max_request_ttl: timedelta = timedelta(seconds=30)

    def evaluate(
        self,
        request: CommandRequest,
        sop: SopDefinition,
        interlocks: InterlockSnapshot,
        mode: SystemMode,
        now: datetime,
    ) -> CommandDecision:
        request_times_are_aware = request.created_at.tzinfo is not None and request.expires_at.tzinfo is not None
        snapshot_time_is_aware = interlocks.observed_at.tzinfo is not None
        if not request_times_are_aware or not snapshot_time_is_aware or now.tzinfo is None:
            return CommandDecision(False, "UTC-aware timestamps are required", now)

        checks = (
            (request.source == "local_operator_console", "commands must originate at the local operator console"),
            (mode is not SystemMode.OBSERVE, "system is observe-only"),
            (request.created_at <= now < request.expires_at, "request is outside its validity window"),
            (
                timedelta(0) < request.expires_at - request.created_at <= self.max_request_ttl,
                "request TTL exceeds the local policy",
            ),
            (bool(request.reason.strip()), "operator reason is required"),
            (request.sop_id == sop.sop_id and request.sop_revision == sop.revision, "SOP revision mismatch"),
            (request.sop_digest == sop.digest(), "SOP digest mismatch"),
            (request.asset_class == sop.asset_class, "asset class is outside the SOP"),
            (request.command == sop.command and request.unit == sop.unit, "command or unit is outside the SOP"),
            (sop.minimum <= request.requested_value <= sop.maximum, "requested value is outside SOP limits"),
            (abs(request.requested_value - request.current_value) <= sop.max_step, "requested step exceeds SOP limit"),
            (
                all(approval.strip() for approval in request.approvals)
                and len(set(request.approvals)) == len(request.approvals)
                and len(request.approvals) >= sop.required_approvals,
                "required independent approvals are missing",
            ),
            (interlocks.asset_id == request.asset_id, "interlock snapshot asset mismatch"),
            (
                timedelta(0) <= now - interlocks.observed_at <= self.max_snapshot_age,
                "interlock snapshot is stale or future-dated",
            ),
            (interlocks.healthy, "interlock service is unhealthy"),
            (not interlocks.emergency_stop_active, "emergency stop is active"),
            (bool(interlocks.permissives) and all(interlocks.permissives.values()), "one or more permissives are false"),
        )
        for allowed, reason in checks:
            if not allowed:
                return CommandDecision(False, reason, now)
        return CommandDecision(True, "edge policy and mirrored interlocks passed", now)


@dataclass(slots=True)
class SimulatedControlAdapter:
    """A deterministic adapter that cannot be used for real site control."""

    simulation_only: bool = True
    prepared: set[str] = field(default_factory=set)
    values: dict[str, float] = field(default_factory=dict)

    def prepare(self, request: CommandRequest, interlocks: InterlockSnapshot) -> bool:
        if not interlocks.healthy or interlocks.emergency_stop_active or not all(interlocks.permissives.values()):
            return False
        self.prepared.add(request.request_id)
        return True

    def commit(self, request: CommandRequest) -> float:
        if request.request_id not in self.prepared:
            raise RuntimeError("command was not prepared")
        self.values[request.asset_id] = request.requested_value
        return request.requested_value

    def readback(self, request: CommandRequest) -> float:
        if request.asset_id not in self.values:
            raise RuntimeError("simulated readback is unavailable")
        return self.values[request.asset_id]


@dataclass(slots=True)
class CommandOrchestrator:
    mode: SystemMode
    safety: SafetyKernel
    adapter: ControlAdapter
    journal: AuditJournal
    completed_keys: dict[str, tuple[str, CommandAck]] = field(default_factory=dict)

    def submit(
        self,
        request: CommandRequest,
        sop: SopDefinition,
        interlocks: InterlockSnapshot,
        now: datetime | None = None,
    ) -> CommandAck:
        now = now or datetime.now(timezone.utc)
        if request.idempotency_key in self.completed_keys:
            original_digest, original_ack = self.completed_keys[request.idempotency_key]
            if original_digest == request.digest():
                return original_ack
            self.journal.append(request.request_id, CommandState.REJECTED, "idempotency key payload mismatch", now)
            return CommandAck(
                request.request_id,
                CommandState.REJECTED,
                None,
                None,
                "idempotency key was already used for a different request payload",
                now,
            )
        self.journal.append(request.request_id, CommandState.PROPOSED, "request received", now)
        if request.source == "local_operator_console":
            self.journal.append(request.request_id, CommandState.OPERATOR_SELECTED, "approved SOP selected locally", now)

        if self.mode is SystemMode.SITE_CONTROL and self.adapter.simulation_only:
            return self._close(request, CommandState.REJECTED, None, None, "simulation adapter cannot enter site-control mode", now)

        decision = self.safety.evaluate(request, sop, interlocks, self.mode, now)
        if not decision.allowed:
            return self._close(request, CommandState.REJECTED, None, None, decision.reason, now)
        self.journal.append(request.request_id, CommandState.APPROVED, decision.reason, now)
        self.journal.append(request.request_id, CommandState.INTERLOCK_CHECKED, "mirrored permissives passed", now)

        if not self.adapter.prepare(request, interlocks):
            return self._close(request, CommandState.FAILED, None, None, "PLC-side prepare rejected", now)
        self.journal.append(request.request_id, CommandState.PREPARED, "adapter prepared; PLC interlocks re-checked", now)

        try:
            applied = self.adapter.commit(request)
            self.journal.append(request.request_id, CommandState.DISPATCHED, "command committed to the allowlisted adapter", now)
            readback = self.adapter.readback(request)
        except Exception as error:
            return self._close(request, CommandState.FAILED, None, None, f"adapter failure: {type(error).__name__}", now)
        self.journal.append(request.request_id, CommandState.ACKNOWLEDGED, "adapter acknowledgement received", now)
        if abs(readback - request.requested_value) > 1e-9:
            return self._close(request, CommandState.FAILED, applied, readback, "readback mismatch", now)
        return self._close(request, CommandState.VERIFIED, applied, readback, "simulated command readback verified", now)

    def _close(
        self,
        request: CommandRequest,
        state: CommandState,
        applied: float | None,
        readback: float | None,
        message: str,
        now: datetime,
    ) -> CommandAck:
        ack = CommandAck(request.request_id, state, applied, readback, message, now)
        self.journal.append(request.request_id, state, message, now)
        self.completed_keys[request.idempotency_key] = (request.digest(), ack)
        return ack
