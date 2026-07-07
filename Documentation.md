# Documentation

## Status — 2026-07-07

All milestones M1–M8 complete. Live at https://transient-energy-ems.onrender.com,
self-test at /tests/ (46/46). Ceetrix story 1 gates G1–G6 passed, story done.

## Decisions

| Decision | Why |
|----------|-----|
| Rebuild as vanilla JS instead of running the `.dc.html` mockup | The dc-runtime needs `window.React` injected by an external harness — it cannot run standalone. A dependency-free rebuild is smaller, testable, and deploys anywhere forever. |
| Hash routing (`#/screen`) | Deep links + back/forward on a static host with zero server config (no rewrite rules needed). |
| localStorage behind a single `store` module | "No server and DB" is the brief; the demo still needs durable choices (economics, recommendations, review). One boundary keeps it testable — integration tests reload the iframe and assert re-hydration. |
| Deterministic connector tests (status-keyed, no randomness) | Stable assertions; DEGRADED must warn every time — a demo that randomly fails reads as broken. |
| In-browser test harness instead of Playwright/Jest | Zero dependencies was a hard constraint. The harness ships with the app, so the deployed site can prove itself — the same 46 tests run on the live URL. |
| Print via `body.printing-report` + visibility rules | Isolates the report sheet without a second template; spy-able (`window.print`) in tests. |
| Public GitHub repo | Render deploys public repos without GitHub-app wiring; content is fictional. `uploads/` (real client decks) is gitignored. |
| Economics editor added to top bar | The mockup declared `gasPrice/elecPrice/opHours` as editable props; the prototype makes them a real control so the "everything reprices" story is demonstrable. |

## Known numbers (contract prices: gas $28, elec $95, 8000 h)

- Site: 152.5 MW input · 112.3 useful · 37.7 losses · $5.9k/h (≈$47.3M/yr)
- Plan: 9 measures · 15.4 MW · $4.74M/yr · 29.6 ktCO₂/yr (10.1% of 295 kt)
- Simulate levers at full: 4.79 MW (gas 4.34 + elec 0.45)
- Program to date: 27.0 GWh avoided · $1.03M · verified realization 96% / 117% / 93%

## Deviations from mockup

- Benchmark "identified reduction" percent is computed (10.1%) instead of the mockup's
  hardcoded 10.0%; it now tracks economics/recommendations honestly.
- Buttons that were dead in the mockup now act: CREATE RECOMMENDATION, EXPORT PDF,
  SEND TO REVIEW, TEST CONNECTION, EDIT MAPPING (read-only modal), ECONOMICS.

## Operations

- Redeploy: push to `main` (auto-deploy) or `render deploys create <serviceID> --confirm`.
- Reset a visitor's demo: clear site data (keys `te-ems:v1:*`).
- Spec history: Ceetrix story 1 (PRD, design, 9 tasks with evidence).
