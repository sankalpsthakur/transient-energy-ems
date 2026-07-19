/* Transient Energy EnMS — self-contained test runner.
   Drives the real app in an iframe: unit, ui-component, integration (reload persistence), e2e journeys. */
'use strict';

const APP_URL = '../index.html';
const STORE_PREFIX = 'te-ems:v1:';
const frame = document.getElementById('app-frame');
const resultsEl = document.getElementById('results');
const summaryEl = document.getElementById('summary');

const results = { done: false, total: 0, passed: 0, failed: 0, suites: [] };
let currentSuite = null;

/* ---------------- infra ---------------- */

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function waitFor(fn, timeout = 5000, every = 40) {
  const t0 = Date.now();
  for (;;) {
    let v = null;
    try { v = fn(); } catch (e) { v = null; }
    if (v) return v;
    if (Date.now() - t0 > timeout) throw new Error('waitFor timeout after ' + timeout + 'ms');
    await sleep(every);
  }
}

function win() { return frame.contentWindow; }
function doc() { return frame.contentWindow.document; }
function q(sel) { return doc().querySelector(sel); }
function qa(sel) { return Array.from(doc().querySelectorAll(sel)); }

function clickEl(el) {
  if (!el) throw new Error('clickEl: element not found');
  const W = win();
  el.dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true, view: W }));
}

function setSlider(sel, value) {
  const el = q(sel);
  if (!el) throw new Error('slider not found: ' + sel);
  el.value = String(value);
  const W = win();
  el.dispatchEvent(new W.Event('input', { bubbles: true }));
}

function clearStore() {
  const gone = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.indexOf(STORE_PREFIX) === 0) gone.push(k);
  }
  gone.forEach(k => localStorage.removeItem(k));
}

async function freshApp(hash) {
  frame.src = 'about:blank';
  await sleep(30);
  frame.src = APP_URL + (hash || '#/balance');
  await waitFor(() => { try { return win().__EMS_READY__ === true; } catch (e) { return false; } });
  await sleep(30);
  return win();
}

async function reloadApp() {
  const w = win();
  try { w.__EMS_READY__ = false; } catch (e) { /* noop */ }
  w.location.reload();
  await waitFor(() => { try { return win().__EMS_READY__ === true; } catch (e) { return false; } });
  await sleep(30);
  return win();
}

async function nav(view) {
  clickEl(q(`[data-test="nav-${view}"]`));
  await waitFor(() => win().EMS.state.view === view);
  await sleep(20);
}

/* ---------------- assertions ---------------- */

function ok(cond, msg) { if (!cond) throw new Error(msg || 'expected truthy'); }
function eq(actual, expected, msg) {
  if (actual !== expected) throw new Error(`${msg || 'eq'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function near(actual, expected, tol, msg) {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${msg || 'near'}: expected ${expected}±${tol}, got ${actual}`);
}
function contains(hay, needle, msg) {
  if (String(hay).indexOf(needle) === -1) throw new Error(`${msg || 'contains'}: "${needle}" not in "${String(hay).slice(0, 220)}"`);
}

/* ---------------- reporting ---------------- */

function suite(name) {
  currentSuite = { name, el: null, cases: [] };
  results.suites.push(currentSuite);
  const div = document.createElement('div');
  div.className = 'suite';
  div.innerHTML = `<h2>${name}</h2>`;
  resultsEl.appendChild(div);
  currentSuite.el = div;
}

async function test(name, fn) {
  results.total += 1;
  const row = document.createElement('div');
  try {
    await fn();
    results.passed += 1;
    currentSuite.cases.push({ name, pass: true });
    row.className = 'case pass';
    row.innerHTML = `<span class="st">PASS</span><span class="nm">${name}</span>`;
  } catch (e) {
    results.failed += 1;
    currentSuite.cases.push({ name, pass: false, error: String(e.message || e) });
    row.className = 'case fail';
    row.innerHTML = `<span class="st">FAIL</span><span class="nm">${name}</span><span class="err">${String(e.message || e)}</span>`;
    console.error('[FAIL]', name, e);
  }
  currentSuite.el.appendChild(row);
  summaryEl.textContent = `PASS ${results.passed} · FAIL ${results.failed} / ${results.total}`;
}

/* ================================================================ RUN */

(async function run() {
  /* ---------------- UNIT — calc engine ---------------- */
  suite('UNIT · calc engine');
  clearStore();
  await freshApp();
  const C = () => win().EMS.calc;
  const D = () => win().EMS.data;

  await test('usdYr: 3.8 MW gas at defaults = $851,200/yr', () => near(C().usdYr(3.8, 'gas'), 851200, 1));
  await test('usdYr: 0.9 MW elec at defaults = $684,000/yr', () => near(C().usdYr(0.9, 'elec'), 684000, 1));
  await test('usdYr: honors custom econ (1 MW gas, $50, 1000 h = $50,000)', () => near(C().usdYr(1, 'gas', { gas: 50, elec: 95, hours: 1000 }), 50000, 0.01));
  await test('usdYr: non-finite input returns 0', () => eq(C().usdYr(NaN, 'gas'), 0));
  await test('co2Yr: gas factor 0.202 → 1 MW = 1.616 kt/yr', () => near(C().co2Yr(1, 'gas'), 1.616, 0.001));
  await test('co2Yr: elec factor 0.45 → 1 MW = 3.6 kt/yr', () => near(C().co2Yr(1, 'elec'), 3.6, 0.001));
  await test('payback: clamps to 0.1 yr minimum', () => eq(C().payback(0, 100000), 0.1));
  await test('payback: 120k capex on $851.2k/yr ≈ 0.141 yr', () => near(C().payback(120, 851200), 0.141, 0.001));
  await test('payback: zero savings → Infinity (no crash)', () => eq(C().payback(100, 0), Infinity));
  await test('costRate: defaults = $5,911.5/h', () => near(C().costRate(), 5911.5, 0.01));
  await test('fmtUsd: $851k / $4.74M formatting', () => { eq(C().fmtUsd(851200), '$851k'); eq(C().fmtUsd(4736000), '$4.74M'); });
  await test('leverDelta: O₂ at min 2.8 = 1.70 MW; at base = 0; wrong direction clamps to 0', () => {
    const o2 = D().LEVERS.find(l => l.k === 'o2');
    near(C().leverDelta(o2, 2.8), 1.70, 0.001);
    eq(C().leverDelta(o2, 4.8), 0);
    eq(C().leverDelta(o2, 5.4), 0);
  });
  await test('simImpact: all levers at base = 0 MW', () => near(C().simImpact(D().SIM_BASE).mw, 0, 1e-9));
  await test('simImpact: O₂ at min = 1.70 MW, $380.8k/yr gas', () => {
    const s = Object.assign({}, D().SIM_BASE, { o2: 2.8 });
    const imp = C().simImpact(s);
    near(imp.mw, 1.70, 0.001);
    near(imp.usd, 380800, 200);
    near(imp.elec, 0, 1e-9);
  });
  await test('simImpact: all levers maxed = 4.79 MW (gas 4.34 + elec 0.45)', () => {
    const imp = C().simImpact({ hp: 8.0, o2: 2.8, cap: 6.2, cond: 75 });
    near(imp.mw, 4.79, 0.01);
    near(imp.gas, 4.34, 0.01);
    near(imp.elec, 0.45, 0.01);
  });
  await test('portfolio: 9 base measures = 15.4 MW, $4.736M/yr, 29.65 ktCO₂/yr', () => {
    const p = C().portfolio(D().OPPORTUNITIES);
    near(p.mw, 15.4, 0.001);
    near(p.usd, 4736000, 5);
    near(p.co2, 29.648, 0.01);
    eq(p.count, 9);
  });
  await test('portfolio: status pipeline counts 2/2/1/1/3', () => {
    const b = C().portfolio(D().OPPORTUNITIES).byStatus;
    eq(b.identified.n, 2); eq(b.validated.n, 2); eq(b.approved.n, 1); eq(b.implementing.n, 1); eq(b.verified.n, 3);
  });

  /* ---------------- UI-COMPONENT — per screen ---------------- */
  suite('UI-COMPONENT · screens');
  clearStore();
  await freshApp();

  await test('shell: rail renders 9 entries, balance active on load', () => {
    eq(qa('[data-test^="nav-"]').length, 9);
    ok(q('[data-test="nav-balance"]').classList.contains('active'), 'balance nav active');
    ok(q('#screen-balance').classList.contains('visible'), 'balance screen visible');
  });
  await test('shell: fictional and read-only boundary is always visible', () => {
    const boundary = q('[data-test="demo-boundary"]');
    ok(boundary, 'boundary exists');
    contains(boundary.textContent, 'FICTIONAL');
    contains(boundary.textContent, 'READ-ONLY');
    contains(boundary.textContent, 'no plant connection');
  });
  await test('shell: every nav entry shows its screen and active state follows', async () => {
    for (const v of ['hotspots', 'opportunities', 'tracking', 'simulate', 'benchmark', 'report', 'connectors', 'control', 'balance']) {
      await nav(v);
      ok(q(`#screen-${v}`).classList.contains('visible'), v + ' visible');
      ok(q(`[data-test="nav-${v}"]`).classList.contains('active'), v + ' nav active');
      eq(qa('.screen.visible').length, 1, 'exactly one visible screen');
    }
  });
  await test('balance: 5 KPIs with expected values', () => {
    const vals = qa('[data-test="bal-kpi-v"]').map(e => e.textContent);
    eq(vals.length, 5);
    contains(vals[0], '152.5'); contains(vals[1], '112.3'); contains(vals[2], '37.7');
    contains(vals[3], '$5.9k'); contains(vals[4], '15.4');
  });
  await test('balance: sankey has 14 nodes, 19 links, 4 clickable loss nodes', () => {
    eq(qa('[data-test="sankey-svg"] g').length, 14);
    eq(qa('[data-test="sankey-link"]').length, 19);
    eq(qa('[data-hs]').length, 4);
  });
  await test('hotspots: 6 ranked cards; selection drives detail', async () => {
    await nav('hotspots');
    eq(qa('[data-hs-sel]').length, 6);
    clickEl(q('[data-test="hs-card-hs3"]'));
    await waitFor(() => q('[data-test="hs-detail-name"]').textContent.indexOf('F-3') !== -1);
    ok(q('[data-test="hs-pdm"]'), 'hs3 has PdM block');
    contains(q('[data-test="hs-detail-name"]').textContent, 'Furnace F-3 fouling');
  });
  await test('hotspots: PdM block absent where no signal (hs2); hs1 has 4 evidence items', async () => {
    clickEl(q('[data-test="hs-card-hs2"]'));
    await waitFor(() => q('[data-test="hs-detail-name"]').textContent.indexOf('flue') !== -1);
    eq(q('[data-test="hs-pdm"]'), null, 'hs2 has no PdM block');
    clickEl(q('[data-test="hs-card-hs1"]'));
    await waitFor(() => q('[data-test="hs-detail-name"]').textContent.indexOf('Steam distribution') !== -1);
    eq(qa('[data-test="hs-evidence"] .evidence-item').length, 4);
  });
  await test('opportunities: 9 rows, pipeline 2/2/1/1/3, totals header correct', async () => {
    await nav('opportunities');
    eq(qa('[data-test="opp-row"]').length, 9);
    contains(q('[data-test="pipe-identified"]').textContent, '2');
    contains(q('[data-test="pipe-verified"]').textContent, '3');
    contains(q('[data-test="opp-totals"]').textContent, '15.4 MW');
    contains(q('[data-test="opp-totals"]').textContent, '$4.74M');
  });
  await test('opportunities: row selection switches solution + M&V detail', async () => {
    clickEl(q('[data-opp-sel="op4"]'));
    await waitFor(() => q('[data-test="opp-sol"]').textContent.indexOf('zirconia') !== -1);
    contains(q('[data-test="opp-mv"]').textContent, 'stack O₂');
  });
  await test('simulate: 4 sliders at plant values; O₂→min shows −1.70 MW and combined 1.70', async () => {
    await nav('simulate');
    eq(qa('input[data-lever]').length, 4);
    eq(q('[data-test="sim-mw"]').textContent, '0.00');
    setSlider('[data-test="slider-o2"]', 2.8);
    await waitFor(() => q('[data-test="sim-mw"]').textContent === '1.70');
    contains(q('[data-sim-delta="o2"]').textContent, '1.70');
    eq(q('[data-test="sim-create"]').getAttribute('data-inactive'), 'false');
  });
  await test('simulate: RESET restores plant values and zero impact', async () => {
    clickEl(q('[data-test="sim-reset"]'));
    await waitFor(() => q('[data-test="sim-mw"]').textContent === '0.00');
    eq(q('[data-test="sim-create"]').getAttribute('data-inactive'), 'true');
    eq(q('[data-test="slider-o2"]').value, '4.8');
  });
  await test('tracking: KPIs, 12 dots, 8 avoided bars, 3 verified cards (96/117/93%)', async () => {
    await nav('tracking');
    const k = qa('[data-test="trk-kpi-v"]').map(e => e.textContent);
    contains(k[0], '27.0'); contains(k[1], '$1.03'); contains(k[2], '6.1'); contains(k[3], '−4.6');
    eq(qa('[data-test="trk-dot"]').length, 12);
    eq(qa('[data-test="trk-bar"]').length, 8);
    eq(qa('[data-test="mv-pct"]').map(e => e.textContent).join(','), '96%,117%,93%');
  });
  await test('benchmark: 4 sites with Nordhaven highlighted at 3.42, 5 EnPIs, scope split', async () => {
    await nav('benchmark');
    eq(qa('[data-test="bm-sites"] .bm-site').length, 4);
    contains(q('[data-test="bm-site-me"]').textContent, 'Nordhaven');
    contains(q('[data-test="bm-site-me"]').textContent, '3.42');
    eq(qa('[data-test="bm-enpis"] .enpi-row').length, 5);
    contains(q('[data-test="carbon-panel"]').textContent, '295');
    contains(q('[data-test="carbon-panel"]').textContent, 'SCOPE 1 · 207');
    contains(q('[data-test="bm-reduction"]').textContent, '−29.6');
  });
  await test('reporting: sheet renders 4 EnPI rows + 2 signatures, no review chip initially', async () => {
    await nav('report');
    ok(q('[data-test="report-sheet"]'), 'sheet present');
    eq(qa('[data-test="rpt-enpi"]').length, 4);
    eq(qa('[data-test="sig"]').length, 2);
    eq(q('[data-test="review-chip"]'), null, 'no review chip on fresh state');
  });
  await test('connectors: 9 cards with correct status colors; LIMS test disabled', async () => {
    await nav('connectors');
    eq(qa('[data-conn-sel]').length, 9);
    const bg = id => win().getComputedStyle(q(`[data-test="conn-dot-${id}"]`)).backgroundColor;
    eq(bg('c1'), 'rgb(87, 181, 132)', 'c1 SIMULATED green');
    eq(bg('c6'), 'rgb(217, 164, 65)', 'c6 SIMULATED WARNING amber');
    eq(bg('c8'), 'rgb(95, 107, 118)', 'c8 AVAILABLE grey');
    clickEl(q('[data-test="conn-card-c8"]'));
    await waitFor(() => q('[data-test="conn-detail-name"]').textContent === 'LIMS');
    ok(q('[data-test="conn-test"]').disabled, 'LIMS test button disabled');
  });
  await test('governed control: three fictional SOPs and the no-cloud control boundary render', async () => {
    await nav('control');
    eq(qa('[data-sop-sel]').length, 3);
    contains(q('[data-test="control-boundary"]').textContent, 'NO CLOUD-TO-ACTUATOR PATH');
    contains(q('[data-test="command-flow"]').textContent, 'OPERATOR SELECTS SOP');
    contains(q('[data-test="command-flow"]').textContent, 'PLC INTERLOCK RE-CHECK');
    clickEl(q('[data-test="sop-card-sop2"]'));
    await waitFor(() => q('[data-test="sop-title"]').textContent.indexOf('Header') !== -1);
    eq(qa('[data-test="sop-permissives"] span').length, 4);
  });
  await test('governed control: operator review runs a local fixture and records the audit path', async () => {
    clickEl(q('[data-test="control-review"]'));
    await waitFor(() => q('#modal-overlay').classList.contains('open'));
    contains(q('#modal').textContent, 'no endpoint, credential, PLC, or actuator');
    contains(q('#modal').textContent, 'INDEPENDENT APPROVALS');
    clickEl(q('[data-test="control-execute"]'));
    await waitFor(() => !q('#modal-overlay').classList.contains('open'));
    eq(qa('[data-test="control-run"]').length, 1);
    contains(q('[data-test="control-run"]').textContent, 'SELECTED → APPROVED → INTERLOCKS → PREPARED → ACK → READBACK');
    contains(q('[data-test="control-run"]').textContent, 'SIMULATED VERIFIED');
    contains(q('[data-test="toast"]').textContent, 'no endpoint, credential, PLC, or actuator was contacted');
  });
  await test('economics popover: opens with defaults, clamps out-of-range elec 999 → 250', async () => {
    clickEl(q('#econ-chip'));
    await waitFor(() => q('#econ-popover').classList.contains('open'));
    eq(q('#econ-gas').value, '28'); eq(q('#econ-elec').value, '95'); eq(q('#econ-hours').value, '8000');
    q('#econ-elec').value = '999';
    clickEl(q('[data-test="econ-apply"]'));
    await waitFor(() => q('#econ-chip').textContent.indexOf('ELEC $250') !== -1);
    clearStore(); win().EMS.renderAll(); // restore defaults for next suites
  });

  /* ---------------- INTEGRATION — persistence across reload ---------------- */
  suite('INTEGRATION · browser-store persistence');
  clearStore();
  await freshApp();

  await test('fresh context boots with default economics and 9 measures', async () => {
    contains(q('#econ-chip').textContent, 'GAS $28');
    contains(q('#econ-chip').textContent, 'ELEC $95');
    await nav('opportunities');
    eq(qa('[data-test="opp-row"]').length, 9);
  });
  await test('economics edit survives reload and reprices measures ($684k → $1.08M)', async () => {
    clickEl(q('#econ-chip'));
    await waitFor(() => q('#econ-popover').classList.contains('open'));
    q('#econ-elec').value = '150';
    clickEl(q('[data-test="econ-apply"]'));
    await waitFor(() => q('#econ-chip').textContent.indexOf('ELEC $150') !== -1);
    await reloadApp();
    contains(q('#econ-chip').textContent, 'ELEC $150', 'persisted after reload');
    await nav('opportunities');
    contains(q('[data-test="opp-rows"]').textContent, '$1.08M', '0.9 MW elec at $150 = $1.08M/yr');
  });
  await test('economics reset restores defaults', async () => {
    clickEl(q('#econ-chip'));
    await waitFor(() => q('#econ-popover').classList.contains('open'));
    clickEl(q('[data-test="econ-reset"]'));
    await waitFor(() => q('#econ-chip').textContent.indexOf('ELEC $95') !== -1);
  });
  await test('created recommendation survives reload as measure row 10', async () => {
    await nav('simulate');
    setSlider('[data-test="slider-o2"]', 2.8);
    await waitFor(() => q('[data-test="sim-mw"]').textContent === '1.70');
    clickEl(q('[data-test="sim-create"]'));
    await nav('opportunities');
    eq(qa('[data-test="opp-row"]').length, 10);
    await reloadApp();
    await nav('opportunities');
    eq(qa('[data-test="opp-row"]').length, 10, 'recommendation persisted');
    contains(q('[data-test="opp-rows"]').textContent, 'Envelope change 01');
  });
  await test('report review status survives reload', async () => {
    await nav('report');
    clickEl(q('[data-test="send-review"]'));
    await waitFor(() => q('[data-test="review-chip"]'));
    await reloadApp();
    await nav('report');
    ok(q('[data-test="review-chip"]'), 'review chip persisted');
    contains(q('[data-test="review-chip"]').textContent, 'IN REVIEW');
  });
  await test('corrupt stored value falls back to defaults without crashing', async () => {
    localStorage.setItem(STORE_PREFIX + 'econ', '{corrupt json!!');
    await reloadApp();
    contains(q('#econ-chip').textContent, 'GAS $28', 'fell back to default econ');
    ok(win().EMS, 'app booted despite corrupt key');
  });
  await test('clearAll restores the demo to first-visit state', async () => {
    win().EMS.store.clearAll();
    await reloadApp();
    await nav('opportunities');
    eq(qa('[data-test="opp-row"]').length, 9, 'recommendations gone');
    await nav('report');
    eq(q('[data-test="review-chip"]'), null, 'review status gone');
  });

  /* ---------------- E2E JOURNEYS ---------------- */
  suite('E2E · cross-screen journeys');
  clearStore();
  await freshApp();

  await test('J1 · Sankey loss node → Hotspots pre-selected → OPEN THE PLAN → Opportunities', async () => {
    clickEl(q('[data-test="sankey-loss-hs1"]'));
    await waitFor(() => win().EMS.state.view === 'hotspots');
    eq(win().EMS.state.hs, 'hs1');
    contains(q('[data-test="hs-detail-name"]').textContent, 'Steam distribution & condensate');
    clickEl(q('[data-test="open-plan-link"]'));
    await waitFor(() => win().EMS.state.view === 'opportunities');
  });
  await test('J2 · zero-impact CREATE is refused; moved lever creates persisted recommendation', async () => {
    await nav('simulate');
    clickEl(q('[data-test="sim-create"]'));
    await waitFor(() => qa('[data-test="toast"]').length > 0);
    contains(qa('[data-test="toast"]').map(t => t.textContent).join(' '), 'MOVE A LEVER');
    await nav('opportunities');
    eq(qa('[data-test="opp-row"]').length, 9, 'nothing added on refused create');
    await nav('simulate');
    setSlider('[data-test="slider-o2"]', 3.6);
    setSlider('[data-test="slider-hp"]', 8.8);
    await waitFor(() => Number(q('[data-test="sim-mw"]').textContent) > 1.3);
    clickEl(q('[data-test="sim-create"]'));
    await waitFor(() => qa('[data-test="toast"]').some(t => t.textContent.indexOf('RECOMMENDATION CREATED') !== -1));
    await nav('opportunities');
    eq(qa('[data-test="opp-row"]').length, 10);
    contains(q('[data-test="opp-sol"]').textContent, 'Boiler excess O₂ 4.8 → 3.6');
    await reloadApp();
    await nav('opportunities');
    eq(qa('[data-test="opp-row"]').length, 10, 'survives reload');
  });
  await test('J3 · economics ripple: elec $150 → new $/yr on Opportunities + cost rate on Balance', async () => {
    clickEl(q('#econ-chip'));
    await waitFor(() => q('#econ-popover').classList.contains('open'));
    q('#econ-elec').value = '150';
    clickEl(q('[data-test="econ-apply"]'));
    await waitFor(() => q('#econ-chip').textContent.indexOf('ELEC $150') !== -1);
    await nav('opportunities');
    contains(q('[data-test="opp-rows"]').textContent, '$1.08M');
    await nav('balance');
    contains(qa('[data-test="bal-kpi-v"]')[3].textContent, '$7.3k', 'cost rate repriced');
    clickEl(q('#econ-chip'));
    await waitFor(() => q('#econ-popover').classList.contains('open'));
    clickEl(q('[data-test="econ-reset"]'));
    await waitFor(() => q('#econ-chip').textContent.indexOf('ELEC $95') !== -1);
  });
  await test('J4 · report: EXPORT invokes print with report-only styling; SEND TO REVIEW is idempotent', async () => {
    await nav('report');
    win().__printed = false;
    win().print = function () { win().__printed = true; };
    clickEl(q('[data-test="export-pdf"]'));
    ok(win().__printed, 'window.print invoked');
    ok(doc().body.classList.contains('printing-report'), 'print scope class applied');
    await waitFor(() => !doc().body.classList.contains('printing-report'));
    clickEl(q('[data-test="send-review"]'));
    await waitFor(() => q('[data-test="review-chip"]'));
    contains(q('[data-test="review-chip"]').textContent, 'IN REVIEW');
    clickEl(q('[data-test="send-review"]'));
    await waitFor(() => qa('[data-test="toast"]').some(t => t.textContent.indexOf('ALREADY IN REVIEW') !== -1));
    await reloadApp();
    await nav('report');
    ok(q('[data-test="review-chip"]'), 'review persists across reload');
  });
  await test('J5 · connector fixture checks are explicitly simulated; unconfigured is unavailable', async () => {
    await nav('connectors');
    clickEl(q('[data-test="conn-card-c1"]'));
    await waitFor(() => q('[data-test="conn-detail-name"]').textContent.indexOf('DCS') !== -1);
    clickEl(q('[data-test="conn-test"]'));
    await waitFor(() => q('[data-test="test-result"]'));
    contains(q('[data-test="test-result"]').textContent, 'SIMULATED OK');
    contains(q('[data-test="test-result"]').textContent, 'no endpoint or authentication was contacted');
    contains(q('[data-test="test-result"]').textContent, 'LAST TEST');
    clickEl(q('[data-test="conn-card-c6"]'));
    await waitFor(() => q('[data-test="conn-detail-name"]').textContent.indexOf('Tariffs') !== -1);
    clickEl(q('[data-test="conn-test"]'));
    await waitFor(() => q('[data-test="test-result"]'));
    contains(q('[data-test="test-result"]').textContent, 'WARNING');
    clickEl(q('[data-test="conn-card-c8"]'));
    await waitFor(() => q('[data-test="conn-detail-name"]').textContent === 'LIMS');
    ok(q('[data-test="conn-test"]').disabled, 'unconfigured connector cannot be tested');
  });
  await test('J5b · mapping modal opens read-only and closes', async () => {
    clickEl(q('[data-test="conn-map"]'));
    await waitFor(() => q('#modal-overlay').classList.contains('open'));
    contains(q('#modal').textContent, 'READ-ONLY');
    clickEl(q('[data-test="modal-close"]'));
    await waitFor(() => !q('#modal-overlay').classList.contains('open'));
  });
  await test('J6 · deep link #/reporting alias lands on Reporting; bogus hash falls back to Balance; back works', async () => {
    win().location.hash = '#/reporting';
    await waitFor(() => win().EMS.state.view === 'report');
    win().location.hash = '#/simulate';
    await waitFor(() => win().EMS.state.view === 'simulate');
    win().location.hash = '#/bogus-screen';
    await waitFor(() => win().EMS.state.view === 'balance');
    win().history.back();
    await waitFor(() => win().EMS.state.view === 'simulate', 6000);
  });

  /* ---------------- done ---------------- */
  clearStore();
  results.done = true;
  summaryEl.textContent = `${results.failed === 0 ? 'ALL PASS' : 'FAILURES'} · ${results.passed}/${results.total}`;
  summaryEl.className = results.failed === 0 ? 'pass' : 'fail';
  window.__RESULTS__ = results;
})().catch(e => {
  results.done = true;
  results.fatal = String(e && e.message || e);
  summaryEl.textContent = 'FATAL: ' + results.fatal;
  summaryEl.className = 'fail';
  window.__RESULTS__ = results;
  console.error(e);
});
