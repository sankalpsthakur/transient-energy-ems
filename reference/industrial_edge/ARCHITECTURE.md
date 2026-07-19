# Reference architecture

## Trust zones and data flow

```mermaid
flowchart LR
  subgraph L0["Level 0/1 — field and control"]
    Sensors["Meters and sensors"]
    PLC["PLC / safety controller\ninterlocks authoritative"]
    Actuators["Actuators"]
    Sensors --> PLC
    PLC --> Actuators
  end

  subgraph L2["Level 2 — industrial PC"]
    ReadDrivers["Read adapters\nOPC UA / Modbus / S7"]
    Bus["Local event bus"]
    Historian["Local historian\nstore and forward"]
    EMS["EMS analytics\nand recommendations"]
    Console["Local operator console\nselect approved SOP"]
    Safety["Command orchestrator\npolicy + mirrored interlocks"]
    WriteGateway["Governed write gateway\nprepare / commit / readback"]
    Audit["Append-only audit journal"]
    ReadDrivers --> Bus --> Historian
    Bus --> EMS
    EMS --> Console
    Console --> Safety --> WriteGateway
    Safety --> Audit
    WriteGateway --> Audit
  end

  subgraph DMZ["Level 3.5 — outbound conduit"]
    Buffer["Store-and-forward buffer"]
    Uplink["mTLS outbound publisher"]
  end

  subgraph Cloud["Cloud — Azure IoT compatible"]
    IoT["IoT ingestion / Event Hub"]
    Lake["Time-series and analytics"]
    Recommendations["Signed recommendation feed"]
    IoT --> Lake --> Recommendations
  end

  PLC --> ReadDrivers
  Historian --> Buffer --> Uplink --> IoT
  Recommendations -. "advisory only" .-> Console
  WriteGateway --> PLC
```

The cloud link is outbound telemetry by default. If recommendations are imported, they terminate at the operator console and cannot become a command without local SOP selection and approval.

## Command state machine

```mermaid
stateDiagram-v2
  [*] --> Proposed
  Proposed --> OperatorSelected
  OperatorSelected --> Approved
  Approved --> Rejected: policy, freshness, limit, or approval failure
  Approved --> InterlockChecked
  InterlockChecked --> Rejected: permissive false or E-stop active
  InterlockChecked --> Prepared
  Prepared --> Failed: prepare timeout or PLC rejection
  Prepared --> Dispatched
  Dispatched --> Acknowledged
  Dispatched --> Failed: ambiguous or missing acknowledgement
  Acknowledged --> Verified: readback within tolerance
  Acknowledged --> Failed: readback mismatch
  Verified --> [*]
  Rejected --> [*]
  Failed --> [*]
```

## Component boundaries

| Component | Allowed | Forbidden |
|---|---|---|
| Read adapter | Read telemetry and quality; normalize timestamps/units | Device writes, cloud credentials |
| Local bus | Carry versioned telemetry and health envelopes | Long-term storage, command authorization |
| Historian/buffer | Persist sequence and gap markers; replay outbound | Mutate measurements, execute commands |
| Cloud uplink | Publish outbound batches with mTLS and bounded retry | Reach control network drivers |
| EMS analytics | Produce recommendations with evidence and uncertainty | Claim an action was executed |
| Operator console | Select an approved SOP and enter a reason | Override PLC interlocks |
| Safety kernel | Validate identity, SOP digest, limits, freshness, mode, and mirrored permissives | Replace hardwired or PLC safety logic |
| Write gateway | Perform prepare/commit/readback against one allowlisted adapter | General tag writes or arbitrary addresses |
| PLC/safety controller | Enforce final local interlocks and command envelope | Trust cloud or EMS state as a permissive |
| Audit journal | Record every transition and hash-bound request | Store secrets or become the control authority |

## Production qualities not simulated here

IEC 62443 zoning, deterministic field timing, safety integrity, redundant controllers, certificate provisioning, signed configuration, secure boot, OS hardening, clock discipline, offline recovery, protocol-specific quality semantics, failover, commissioning, proof testing, and site-specific hazard analysis require engineering and assurance outside this repository.
