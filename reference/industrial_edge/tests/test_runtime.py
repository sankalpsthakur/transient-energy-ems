from __future__ import annotations

import sys
import unittest
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from industrial_edge.contracts import (  # noqa: E402
    CommandRequest,
    CommandState,
    InterlockSnapshot,
    SopDefinition,
    SystemMode,
    TelemetryPoint,
)
from industrial_edge.control import (  # noqa: E402
    AuditJournal,
    CommandOrchestrator,
    SafetyKernel,
    SimulatedControlAdapter,
)
from industrial_edge.telemetry import MemoryCloudUplink, StoreForwardBuffer, TelemetryService  # noqa: E402


class FixtureReadAdapter:
    def __init__(self, now: datetime) -> None:
        self.now = now

    def read(self) -> tuple[TelemetryPoint, ...]:
        return (TelemetryPoint("fictional-asset-01", "power", 10.0, "kW", "good", self.now, 1),)


class GovernedControlTests(unittest.TestCase):
    def setUp(self) -> None:
        self.now = datetime(2026, 7, 19, 12, 0, tzinfo=timezone.utc)
        self.sop = SopDefinition(
            "sop-fictional-envelope",
            "1.0",
            "Fictional speed envelope",
            "variable_speed_pump",
            "speed_limit",
            "%",
            45.0,
            70.0,
            5.0,
            2,
        )
        self.request = CommandRequest(
            "request-0001",
            "idempotency-0001",
            "local_operator_console",
            "fictional-asset-01",
            self.sop.asset_class,
            self.sop.command,
            58.0,
            60.0,
            self.sop.unit,
            self.sop.sop_id,
            self.sop.revision,
            self.sop.digest(),
            ("fictional-operator", "fictional-supervisor"),
            "Execute the fictional approved SOP",
            self.now,
            self.now + timedelta(seconds=30),
        )
        self.interlocks = InterlockSnapshot(
            self.request.asset_id,
            True,
            False,
            {"local_mode": True, "equipment_ready": True},
            self.now,
        )

    def orchestrator(self, mode: SystemMode = SystemMode.SIMULATION) -> CommandOrchestrator:
        return CommandOrchestrator(mode, SafetyKernel(), SimulatedControlAdapter(), AuditJournal())

    def test_operator_selected_sop_reaches_verified_only_after_prepare_ack_and_readback(self) -> None:
        orchestrator = self.orchestrator()
        ack = orchestrator.submit(self.request, self.sop, self.interlocks, self.now)
        self.assertEqual(ack.state, CommandState.VERIFIED)
        self.assertEqual(ack.readback_value, 58.0)
        self.assertEqual(
            [event.state for event in orchestrator.journal.for_request(self.request.request_id)],
            [
                CommandState.PROPOSED,
                CommandState.OPERATOR_SELECTED,
                CommandState.APPROVED,
                CommandState.INTERLOCK_CHECKED,
                CommandState.PREPARED,
                CommandState.DISPATCHED,
                CommandState.ACKNOWLEDGED,
                CommandState.VERIFIED,
            ],
        )

    def test_cloud_recommendation_cannot_become_a_command(self) -> None:
        request = replace(self.request, source="cloud_recommendation")
        orchestrator = self.orchestrator()
        ack = orchestrator.submit(request, self.sop, self.interlocks, self.now)
        self.assertEqual(ack.state, CommandState.REJECTED)
        self.assertIn("local operator console", ack.message)
        self.assertNotIn(
            CommandState.OPERATOR_SELECTED,
            [event.state for event in orchestrator.journal.for_request(request.request_id)],
        )

    def test_expired_stale_out_of_range_and_missing_approval_requests_fail_closed(self) -> None:
        cases = (
            (replace(self.request, expires_at=self.now), self.interlocks, "validity window"),
            (
                self.request,
                replace(self.interlocks, observed_at=self.now - timedelta(seconds=6)),
                "stale",
            ),
            (replace(self.request, requested_value=80.0), self.interlocks, "outside SOP limits"),
            (replace(self.request, approvals=("fictional-operator",)), self.interlocks, "approvals"),
        )
        for request, interlocks, reason in cases:
            with self.subTest(reason=reason):
                ack = self.orchestrator().submit(request, self.sop, interlocks, self.now)
                self.assertEqual(ack.state, CommandState.REJECTED)
                self.assertIn(reason, ack.message)

    def test_long_ttl_future_interlock_and_naive_timestamps_fail_closed(self) -> None:
        long_ttl = replace(self.request, expires_at=self.now + timedelta(minutes=5))
        future_interlock = replace(self.interlocks, observed_at=self.now + timedelta(seconds=1))
        naive_request = replace(
            self.request,
            created_at=self.request.created_at.replace(tzinfo=None),
            expires_at=self.request.expires_at.replace(tzinfo=None),
        )
        cases = (
            (long_ttl, self.interlocks, "TTL"),
            (self.request, future_interlock, "future-dated"),
            (naive_request, self.interlocks, "UTC-aware"),
        )
        for request, interlocks, reason in cases:
            with self.subTest(reason=reason):
                ack = self.orchestrator().submit(request, self.sop, interlocks, self.now)
                self.assertEqual(ack.state, CommandState.REJECTED)
                self.assertIn(reason, ack.message)

    def test_emergency_stop_and_false_permissive_fail_closed(self) -> None:
        for interlocks in (
            replace(self.interlocks, emergency_stop_active=True),
            replace(self.interlocks, permissives={"local_mode": True, "equipment_ready": False}),
        ):
            with self.subTest(interlocks=interlocks):
                ack = self.orchestrator().submit(self.request, self.sop, interlocks, self.now)
                self.assertEqual(ack.state, CommandState.REJECTED)

    def test_simulator_cannot_enter_site_control_mode(self) -> None:
        ack = self.orchestrator(SystemMode.SITE_CONTROL).submit(
            self.request,
            self.sop,
            self.interlocks,
            self.now,
        )
        self.assertEqual(ack.state, CommandState.REJECTED)
        self.assertIn("simulation adapter", ack.message)

    def test_idempotency_replay_is_stable_but_payload_collision_is_rejected(self) -> None:
        orchestrator = self.orchestrator()
        first = orchestrator.submit(self.request, self.sop, self.interlocks, self.now)
        replay = orchestrator.submit(self.request, self.sop, self.interlocks, self.now)
        collision = orchestrator.submit(
            replace(self.request, request_id="request-0002", requested_value=59.0),
            self.sop,
            self.interlocks,
            self.now,
        )
        self.assertIs(first, replay)
        self.assertEqual(collision.state, CommandState.REJECTED)
        self.assertIn("different request payload", collision.message)
        self.assertEqual(len(orchestrator.journal.for_request(self.request.request_id)), 8)
        self.assertEqual(len(orchestrator.journal.for_request("request-0002")), 1)


class TelemetryTests(unittest.TestCase):
    def test_telemetry_is_outbound_only_and_acknowledged_after_publish(self) -> None:
        now = datetime(2026, 7, 19, 12, 0, tzinfo=timezone.utc)
        uplink = MemoryCloudUplink()
        buffer = StoreForwardBuffer(max_points=10)
        service = TelemetryService(FixtureReadAdapter(now), buffer, uplink)
        self.assertEqual(service.collect(), 1)
        self.assertEqual(len(buffer.pending), 1)
        self.assertEqual(service.flush(), "fixture-batch-0001")
        self.assertEqual(len(buffer.pending), 0)
        self.assertEqual(uplink.batches[0][0]["direction"], "outbound_only")
        self.assertEqual(uplink.batches[0][0]["schema"], "industrial-telemetry-envelope/v1")

    def test_store_forward_buffer_is_bounded_and_counts_drops(self) -> None:
        now = datetime(2026, 7, 19, 12, 0, tzinfo=timezone.utc)
        points = tuple(TelemetryPoint("a", "p", float(i), "kW", "good", now, i) for i in range(5))
        buffer = StoreForwardBuffer(max_points=3)
        buffer.add(points)
        self.assertEqual([point.sequence for point in buffer.pending], [2, 3, 4])
        self.assertEqual(buffer.dropped_points, 2)


if __name__ == "__main__":
    unittest.main()
