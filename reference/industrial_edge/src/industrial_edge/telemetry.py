"""Outbound-only telemetry service and bounded store-and-forward buffer."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Protocol

from .contracts import TelemetryPoint


class ReadAdapter(Protocol):
    def read(self) -> tuple[TelemetryPoint, ...]: ...


class CloudUplink(Protocol):
    def publish(self, batch: tuple[dict, ...]) -> str: ...


@dataclass(slots=True)
class StoreForwardBuffer:
    max_points: int = 10_000
    pending: list[TelemetryPoint] = field(default_factory=list)
    dropped_points: int = 0

    def add(self, points: tuple[TelemetryPoint, ...]) -> None:
        self.pending.extend(points)
        overflow = max(0, len(self.pending) - self.max_points)
        if overflow:
            del self.pending[:overflow]
            self.dropped_points += overflow

    def peek(self, limit: int = 500) -> tuple[TelemetryPoint, ...]:
        return tuple(self.pending[:limit])

    def acknowledge(self, count: int) -> None:
        if count < 0 or count > len(self.pending):
            raise ValueError("invalid acknowledgement count")
        del self.pending[:count]


@dataclass(slots=True)
class MemoryCloudUplink:
    """Captures outbound batches without opening a network connection."""

    batches: list[tuple[dict, ...]] = field(default_factory=list)

    def publish(self, batch: tuple[dict, ...]) -> str:
        self.batches.append(batch)
        return f"fixture-batch-{len(self.batches):04d}"


@dataclass(slots=True)
class TelemetryService:
    adapter: ReadAdapter
    buffer: StoreForwardBuffer
    uplink: CloudUplink

    def collect(self) -> int:
        points = self.adapter.read()
        self.buffer.add(points)
        return len(points)

    def flush(self, limit: int = 500) -> str | None:
        points = self.buffer.peek(limit)
        if not points:
            return None
        payload = tuple(self._envelope(point) for point in points)
        receipt = self.uplink.publish(payload)
        self.buffer.acknowledge(len(points))
        return receipt

    @staticmethod
    def _envelope(point: TelemetryPoint) -> dict:
        payload = asdict(point)
        payload["observed_at"] = point.observed_at.astimezone(timezone.utc).isoformat()
        payload["schema"] = "industrial-telemetry-envelope/v1"
        payload["direction"] = "outbound_only"
        return payload


@dataclass(slots=True)
class FictionalReadAdapter:
    asset_id: str = "fictional-pump-01"
    sequence: int = 0

    def read(self) -> tuple[TelemetryPoint, ...]:
        self.sequence += 1
        now = datetime.now(timezone.utc)
        return (
            TelemetryPoint(self.asset_id, "power", 52.0, "kW", "good", now, self.sequence),
            TelemetryPoint(self.asset_id, "speed_limit", 60.0, "%", "good", now, self.sequence),
        )
