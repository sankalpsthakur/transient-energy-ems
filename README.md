# Transient Energy — EnMS prototype

ISO 50001 energy management for the (fictional) Nordhaven process site.
Nine screens, one loop: **measure → localize → propose → approve → interlock-check → implement → verify → re-baseline**.

Static. Serverless. Zero runtime dependencies. All data fictional and embedded; all state in the visitor's own browser. The live interface carries a permanent fictional/read-only boundary. Its governed-control journey is a local fixture: it opens no endpoint and cannot write to a device.

**Live**: https://transient-energy-ems.onrender.com
**Self-test**: https://transient-energy-ems.onrender.com/tests/

## Screens

| # | Screen | What it answers |
|---|--------|-----------------|
| 01 | Energy Balance | Where do 152.5 MW go? Sankey with clickable loss flows. |
| 02 | Hotspots | Where to look first — ranked by recoverable MW, with evidence and PdM signals. |
| 03 | Opportunities | The plan: 9 measures with MW, $/yr, tCO₂, capex, payback, status pipeline. |
| 04 | Tracking & M&V | Is it sticking? Baseline vs actual, avoided energy, verified realization. |
| 05 | Simulate | What-if on 4 plant levers → create a recommendation into the plan. |
| 06 | Benchmark & Carbon | Against peers, against targets, Scope 1/2 split. |
| 07 | Reporting | The month signed off — ISO 50001 report, print to PDF, send to review. |
| 08 | Connectors | Where the data comes from — status, mapping coverage, simulated tests. |
| 09 | Governed Control | How an operator-selected SOP crosses local policy, mirrored permissives, PLC authority and verified readback — simulation only. |

The **ECONOMICS** control in the top bar (gas price, electricity price, operating hours)
reprices every derived figure across all screens. Edits, created recommendations and
report review status persist in `localStorage` (`te-ems:v1:*`) — clear site data to reset.

## Run

Any static server from the repo root:

```
python3 -m http.server 8080
# → http://localhost:8080          the app
# → http://localhost:8080/tests/   the self-test suite (49 tests)
```

No build. No install.

## Test

`tests/` is a self-contained harness that loads the app in an iframe and runs four suites:
**unit** (calc engine), **ui-component** (per-screen DOM), **integration** (persistence across
real reloads), **e2e journeys** (cross-screen flows). It runs identically against localhost
and the deployed site. Machine-readable results on `window.__RESULTS__`.

## Files

```
index.html    shell: rail, top bar, screen mounts, popover, modal, toasts
styles.css    design tokens + components + print isolation for the report
app.js        data · store · calc · renderers · router  (window.EMS)
tests/        zero-dependency test harness
render.yaml   Render static-site blueprint
platforms/    deterministic platform packaging and cards
reference/industrial_edge/  fictional Python contracts, telemetry buffer and simulator-only command orchestrator
LICENSE       Apache-2.0 license
THIRD_PARTY_NOTICES.md  dependency and asset boundary
```

## Notes

- Fictional site, fictional data. The browser UI remains disconnected; its control receipt is generated only in localStorage. The separate Python reference has no production write adapter and rejects its simulator in site-control mode.
- The deployable app uses system font fallbacks and loads no third-party runtime code, fonts, analytics, or assets.
- Cloud telemetry is outbound-only. Cloud recommendations terminate at the local operator console; PLC and hardwired interlocks remain authoritative.
- Design source: `Transient Energy.dc.html` (requires the dc-runtime harness; kept for reference).
- Spec chain (PRD → design → tasks → gates) managed in Ceetrix, story 1.
