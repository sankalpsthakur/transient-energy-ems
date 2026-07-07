# Prompt

## Goal

A working, publicly hosted prototype of the Transient Energy EnMS for the fictional
Nordhaven process site — experienced, not described. No server, no database.

## Spec

- Re-implement the approved eight-screen design (`Transient Energy.dc.html`) as a
  dependency-free static app: Energy Balance (Sankey with clickable losses), Hotspots,
  Opportunities, Tracking & M&V, Simulate, Benchmark & Carbon, Reporting, Connectors.
- Make every affordance real: lever simulation → recommendation into the plan;
  economics editing that reprices everything; report print-to-PDF and send-to-review;
  connector tests; deep links.
- Persist visitor choices in browser storage only. Transmit nothing.
- Verify all user journeys end-to-end in a real browser — locally and on the live URL.
- Public GitHub repo, deployed as a Render static site.
- Spec discipline via Ceetrix: PRD (EARS) → design (capabilities) → tasks → gates.

## Deliverables

1. `index.html` + `styles.css` + `app.js` — the app
2. `tests/` — self-contained 4-suite test harness (46 tests)
3. `render.yaml` + live Render deployment
4. Five project docs + README
5. Ceetrix story 1 driven through G1–G6
