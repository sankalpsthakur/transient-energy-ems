# Architecture

## Principles

- **Zero dependencies.** No framework, no build, no install. Plain HTML/CSS/JS served
  as static files. The app must run from any static host, unchanged, for years.
- **One state, idempotent renders.** `state` (view, selections, sim levers) + `store`
  (persisted) drive pure render functions per screen. Re-render is always safe.
- **One persistence boundary.** Everything durable goes through `store` —
  a namespaced localStorage wrapper (`te-ems:v1:*`) with JSON codec, corrupt-value
  fallback, and an in-memory Map fallback when storage is unavailable.
- **One derivation engine.** All money/carbon/payback math lives in `calc` — pure
  functions over (dataset, economics). Screens never do arithmetic inline.
- **Observable by tests.** `window.EMS = { data, store, calc, state, go, renderAll }`;
  every interactive element carries a `data-test` attribute. The test harness drives
  the real app, not a simulation of it.
- **Disconnected by construction.** The static UI has no network or device-write client. Its
  governed-control journey produces a browser-local fixture receipt only. A separate Python
  reference models the contracts and state machine with a simulator that is rejected in
  `site_control` mode.
- **Local control authority.** Cloud recommendations cannot reach a driver. The operator must
  select a digest-bound SOP locally; edge policy and mirrored permissives fail closed; the PLC
  or safety controller re-checks its own authoritative interlocks before prepare/commit/readback.

## Structure

```
index.html            static shell + mounts
styles.css            tokens (#0E1114 bg, #E8833A accent, Archivo/IBM Plex Mono),
                      components, @media print isolation of the report sheet
app.js
  DATA                fictional plant dataset (ported verbatim from the mockup)
  store               localStorage wrapper, prefix te-ems:v1:
  calc                usdYr · co2Yr · payback · costRate · leverDelta · simImpact · portfolio
  render*             one renderer per screen; Sankey + tracking chart as inline SVG
  router              hash routes #/balance … #/control, alias #/reporting,
                      unknown → balance via history.replaceState
  events              delegated click/input/keydown; popover; modal; toasts
tests/
  index.html          harness UI (results + live iframe)
  runner.js           four suites: unit, ui-component, integration (reload), journeys
reference/industrial_edge/
  config/             fictional simulation-only deployment contract
  schemas/            bounded command-request JSON Schema
  src/industrial_edge versioned telemetry, SOP, command, interlock, ack and audit contracts;
                      bounded store-forward; safety kernel; simulated prepare/commit/readback
  tests/              fail-closed control and outbound-only telemetry tests
```

## Constraints

- Visual fidelity to the approved mockup — same tokens, layout, copy, numbers.
- Dataset stays internally consistent (152.5 MW input = 112.3 useful + 37.7 losses + 2.5 services;
  hotspot losses ⊂ Sankey losses; portfolio 15.4 MW / $4.74M/yr at contract prices).
- Economics bounds: gas 10–80 $/MWh, elec 40–250 $/MWh, hours 4000–8760 h/yr; inputs clamp.
- localStorage only; clearing site data resets the demo cleanly.
- Live URL must serve over HTTPS with zero console errors.
- No protocol address, customer tag, site setpoint, credential, production write driver, or
  real-site SOP may enter the public reference.
- `site_control` requires a separately assured site adapter; the bundled simulator must reject it.

## Deploy

Public repo `github.com/sankalpsthakur/transient-energy-ems` → Render static site
(`render.yaml`: runtime static, publish path `.`, auto-deploy on commit).
`uploads/` (client material) is gitignored and never leaves the machine.

## Reference control sequence

1. EMS analytics may issue an advisory recommendation.
2. A local operator selects an approved SOP revision and supplies a reason.
3. Two independent local roles approve a digest-bound request with a maximum 30-second TTL.
4. The edge safety kernel checks source, mode, SOP binding, asset/command/unit, range, step,
   approvals, telemetry freshness, E-stop state and mirrored permissives.
5. The allowlisted adapter prepares the command; the PLC re-checks authoritative interlocks.
6. Commit must produce an acknowledgement and readback; timeout, ambiguity or mismatch fails closed.
7. Replays are idempotent; reuse of a key with a different payload is rejected and audited.

The public implementation is an educational scaffold, not a safety system or commissioning recipe.
