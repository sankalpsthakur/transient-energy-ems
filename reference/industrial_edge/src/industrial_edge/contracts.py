"""Versioned contracts shared across the fictional edge services."""

from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass
from datetime import datetime
from enum import Enum


class SystemMode(str, Enum):
    OBSERVE = "observe"
    SIMULATION = "simulation"
    SITE_CONTROL = "site_control"


class CommandState(str, Enum):
    PROPOSED = "proposed"
    OPERATOR_SELECTED = "operator_selected"
    APPROVED = "approved"
    INTERLOCK_CHECKED = "interlock_checked"
    PREPARED = "prepared"
    DISPATCHED = "dispatched"
    ACKNOWLEDGED = "acknowledged"
    VERIFIED = "verified"
    REJECTED = "rejected"
    FAILED = "failed"


@dataclass(frozen=True, slots=True)
class TelemetryPoint:
    asset_id: str
    signal: str
    value: float
    unit: str
    quality: str
    observed_at: datetime
    sequence: int


@dataclass(frozen=True, slots=True)
class InterlockSnapshot:
    asset_id: str
    healthy: bool
    emergency_stop_active: bool
    permissives: dict[str, bool]
    observed_at: datetime


@dataclass(frozen=True, slots=True)
class SopDefinition:
    sop_id: str
    revision: str
    title: str
    asset_class: str
    command: str
    unit: str
    minimum: float
    maximum: float
    max_step: float
    required_approvals: int

    def digest(self) -> str:
        payload = json.dumps(asdict(self), sort_keys=True, separators=(",", ":")).encode("utf-8")
        return hashlib.sha256(payload).hexdigest()


@dataclass(frozen=True, slots=True)
class CommandRequest:
    request_id: str
    idempotency_key: str
    source: str
    asset_id: str
    asset_class: str
    command: str
    requested_value: float
    current_value: float
    unit: str
    sop_id: str
    sop_revision: str
    sop_digest: str
    approvals: tuple[str, ...]
    reason: str
    created_at: datetime
    expires_at: datetime

    def digest(self) -> str:
        payload = asdict(self)
        payload["approvals"] = list(self.approvals)
        payload["created_at"] = self.created_at.isoformat()
        payload["expires_at"] = self.expires_at.isoformat()
        encoded = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
        return hashlib.sha256(encoded).hexdigest()


@dataclass(frozen=True, slots=True)
class CommandDecision:
    allowed: bool
    reason: str
    checked_at: datetime


@dataclass(frozen=True, slots=True)
class CommandAck:
    request_id: str
    state: CommandState
    applied_value: float | None
    readback_value: float | None
    message: str
    acknowledged_at: datetime


@dataclass(frozen=True, slots=True)
class AuditEvent:
    request_id: str
    state: CommandState
    detail: str
    recorded_at: datetime
