# Fictional industrial edge and governed-control scaffold

This is a public-safe reference implementation for a fictional energy-management site. It demonstrates how field telemetry can move through protocol adapters and edge services to an industrial PC and an outbound cloud uplink, while operator-selected SOPs use a separate, locally governed command path.

It contains no customer code, plant tags, network addresses, credentials, setpoints, equipment names, screenshots, or operational data. It is not a PLC program, safety system, control-system certification, or deployment recipe.

## Safety boundary

- Cloud services may publish recommendations; they cannot call device drivers.
- Only the local operator console may create a command request.
- A request must bind an approved SOP revision and digest, authorized operators, a short expiry, a fresh telemetry snapshot, and an idempotency key.
- The edge safety kernel checks policy and a mirrored interlock snapshot.
- The PLC or safety controller must re-check permissives locally before accepting a prepared command. Hardwired and PLC interlocks remain authoritative.
- The default adapter is simulation-only. There is no production protocol write implementation in this repository.
- Every transition is appended through an in-memory journal API; a timeout or ambiguous acknowledgement fails closed. A production journal must add durable, tamper-evident storage.
- Requests use a maximum 30-second lifetime. Exact replays return the original receipt; reuse of an idempotency key with a changed payload is rejected.

## Run the fictional demo

```bash
cd reference/industrial_edge
PYTHONPATH=src python3 -m industrial_edge.demo
PYTHONPATH=src python3 -m unittest discover -s tests -v
```

The demo emits a short JSON audit receipt. It contacts no endpoint, loads no secret, and opens no network socket.

## Production adaptation gates

Before a real-site adapter exists, a site owner must supply and independently validate the asset model, protocol map, SOP governance, role model, control limits, interlock ownership, network conduits, certificate lifecycle, time synchronization, store-and-forward policy, rollback/timeout behavior, commissioning tests, and management-of-change process. A generic scaffold cannot establish those facts.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the trust zones and command state machine.
