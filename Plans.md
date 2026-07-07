# Plans

Ceetrix story 1 — "Explore the Nordhaven plant's energy performance end-to-end — from
live balance to a signed-off ISO 50001 report — at a public demo link, no backend required."

## Milestones

| # | Milestone | Validation | Status |
|---|-----------|------------|--------|
| M1 | Spec chain: PRD (12 EARS requirements) + design (13 capabilities) + 9 tasks | Ceetrix G1 (PRD→design) reports full coverage | ✅ |
| M2 | App shell + store + calc + economics popover | unit suite green; shell component tests green | ✅ |
| M3 | All 8 screens implemented, faithful to mockup | ui-component suite green (per-screen assertions) | ✅ |
| M4 | Interactions: recommend, review, export, connector tests, deep links | journey suite green; zero console errors | ✅ |
| M5 | Test harness: 46 tests across 4 suites, zero dependencies | 46/46 PASS locally in Chrome | ✅ |
| M6 | GitHub public repo + Render static site live | all assets 200 over HTTPS | ✅ |
| M7 | Full journey re-verification on the live URL | harness 46/46 on the deployed site; manual journey pass in Chrome | ✅ |
| M8 | Ceetrix gates closed | coverage G1–G6 pass; story → done | ✅ |

## Test plan (what "verified" means)

- **Unit** — calc engine against known values and boundaries (18 tests).
- **UI-component** — every screen renders its required elements with correct data (12 tests).
- **Integration** — persistence across real reloads: economics, recommendations, review
  status, corrupt-value fallback, clear-all (7 tests).
- **E2E journeys** — J1 balance→hotspot→plan; J2 refuse-empty-create + create + persist;
  J3 economics ripple; J4 report export/review idempotency; J5 connector tests by status;
  J6 routing/deep links/back (9 tests).
- Same suite re-run against the Render URL; plus manual click-through with screenshots.
