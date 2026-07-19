---
title: Transient Energy EnMS
emoji: ⚡
colorFrom: gray
colorTo: yellow
sdk: static
app_file: index.html
fullWidth: true
header: mini
pinned: false
license: apache-2.0
short_description: Fictional energy-management and governed-control workflow.
tags:
- industrial-energy
- energy-management
- iso-50001
- synthetic-data
- measurement-and-verification
- javascript
---

# Transient Energy EnMS

A static, disconnected prototype showing an ISO 50001-style loop: measure, localize, propose, approve, interlock-check, implement, verify, and re-baseline.

> All sites, measurements, equipment states, savings, economics, connector endpoints, and verification results are fictional. This is interface and workflow evidence—not a deployed plant system, ISO 50001 conformity, or evidence of real savings.

## Demonstrated

- energy-balance and loss-localization workflow;
- evidence-backed opportunity ranking;
- measurement-and-verification interaction flow;
- advisory what-if analysis with no operational-write path;
- connector and asset-mapping UX;
- a browser-local governed-control fixture: operator-selected SOP, dual approval, edge policy, PLC authority, acknowledgement, and readback;
- browser-local persistence and a self-contained test harness.

## Not demonstrated

No plant, SCADA, DCS, historian, ERP, meter, weather service, production model, or safety-control system is connected. The control journey writes only a fictional receipt to the visitor's local browser; it has no endpoint, credential, production protocol driver, PLC, or actuator path. The fictional connector states do not establish interoperability with named vendors or protocols.

Cloud recommendations stop at the operator console. PLC and hardwired interlocks remain authoritative. The canonical GitHub repository includes a separate simulator-only Python reference for the contracts and fail-closed state machine; that non-deployable reference is outside this static Space allowlist.

## Reproduce

Canonical deployable source: `https://github.com/sankalpsthakur/transient-energy-ems` limited to the files enumerated by `space-manifest.json`. Design sources and local planning material are outside the Space release boundary.

```bash
python3 -m http.server 8080
# app:   http://localhost:8080
# tests: http://localhost:8080/tests/
```

The exact source commit, package manifest, Hub revision, and logged-out 49/49 self-test receipt must be recorded before this candidate is called live.

## Data and privacy

All demo records are embedded fictional values. User edits persist only in the visitor's browser through `localStorage`. There is no backend, authentication, telemetry upload, analytics, or secret.

Named products and protocols are used only to label fictional integration scenarios. Their owners do not sponsor, endorse, or certify this prototype. Apache-2.0 applies to the allowlisted Space package; `THIRD_PARTY_NOTICES.md` records its dependency and trademark boundary.
