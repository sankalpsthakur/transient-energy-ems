"""Run one fictional telemetry batch and one governed simulated command."""

from __future__ import annotations

import json
from dataclasses import asdict
from datetime import datetime, timedelta, timezone

from .contracts import CommandRequest, InterlockSnapshot, SopDefinition, SystemMode
from .control import AuditJournal, CommandOrchestrator, SafetyKernel, SimulatedControlAdapter
from .telemetry import FictionalReadAdapter, MemoryCloudUplink, StoreForwardBuffer, TelemetryService


def run_demo() -> dict:
    read_adapter = FictionalReadAdapter()
    uplink = MemoryCloudUplink()
    telemetry = TelemetryService(read_adapter, StoreForwardBuffer(), uplink)
    collected = telemetry.collect()
    cloud_receipt = telemetry.flush()

    now = datetime.now(timezone.utc)
    sop = SopDefinition(
        sop_id="sop-fictional-speed-envelope",
        revision="1.0",
        title="Fictional pump speed-limit adjustment",
        asset_class="variable_speed_pump",
        command="speed_limit",
        unit="%",
        minimum=45.0,
        maximum=70.0,
        max_step=5.0,
        required_approvals=2,
    )
    request = CommandRequest(
        request_id="demo-request-0001",
        idempotency_key="demo-idempotency-0001",
        source="local_operator_console",
        asset_id="fictional-pump-01",
        asset_class=sop.asset_class,
        command=sop.command,
        requested_value=58.0,
        current_value=60.0,
        unit=sop.unit,
        sop_id=sop.sop_id,
        sop_revision=sop.revision,
        sop_digest=sop.digest(),
        approvals=("fictional-operator", "fictional-supervisor"),
        reason="Run the embedded SOP fixture",
        created_at=now,
        expires_at=now + timedelta(seconds=30),
    )
    interlocks = InterlockSnapshot(
        asset_id=request.asset_id,
        healthy=True,
        emergency_stop_active=False,
        permissives={"local_mode": True, "equipment_ready": True, "process_window": True},
        observed_at=now,
    )
    journal = AuditJournal()
    orchestrator = CommandOrchestrator(
        SystemMode.SIMULATION,
        SafetyKernel(),
        SimulatedControlAdapter(),
        journal,
    )
    ack = orchestrator.submit(request, sop, interlocks, now)
    return {
        "boundary": "fictional_simulation_no_network_no_device_write",
        "telemetry_points": collected,
        "cloud_receipt": cloud_receipt,
        "command_ack": {
            **asdict(ack),
            "state": ack.state.value,
            "acknowledged_at": ack.acknowledged_at.isoformat(),
        },
        "audit_states": [event.state.value for event in journal.for_request(request.request_id)],
    }


def main() -> int:
    print(json.dumps(run_demo(), indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
