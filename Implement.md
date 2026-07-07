# Implement

Execution brief for Plans.md. One pass, no build step.

## Order of work

1. **Foundation** (`styles.css`, `index.html`, `app.js` head) — tokens from the mockup,
   shell markup, DATA ported verbatim, `store`, `calc`, router, economics popover.
2. **Screens** — balance (Sankey geometry ported from mockup `sankey()`), hotspots,
   opportunities (base measures + stored recommendations through `calc.measureRow`),
   tracking (chart geometry ported from `tracking()`), simulate (targeted DOM updates on
   slider input so drags stay smooth), benchmark, reporting (print isolation via
   `body.printing-report` class), connectors (deterministic simulated tests keyed off status).
3. **Harness** (`tests/`) — iframe driver, `waitFor`, reload helper, print spy,
   46 tests in 4 suites. Gotcha found: `new win().MouseEvent(...)` parses as
   `(new win()).MouseEvent(...)` — bind the window to a variable first.
4. **Ship** — `render.yaml`, docs, push `main`, create Render static site, poll to live.
5. **Verify remote** — assets 200, harness green on the live URL, manual journeys, console clean.

## Commands

```
python3 -m http.server 8471          # local serve
open http://127.0.0.1:8471/tests/    # run the suite
node --check app.js tests/runner.js  # syntax gate
git push origin main                 # auto-deploys via Render
```

## Conventions

- Interactive elements get `data-test="..."`; tests never select by CSS class.
- Renderers write `innerHTML` of their own mount only; events are delegated on `document`.
- Persisted keys: `econ`, `recs`, `report`, `connTests` under prefix `te-ems:v1:`.
- Numbers formatted exactly as the mockup (toFixed widths, en-US locale for thousands).
