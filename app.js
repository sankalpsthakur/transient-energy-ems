/* Transient Energy — EnMS prototype. Nordhaven process site (fictional).
   Static, serverless, zero dependencies. All persistence in the visitor's browser. */
'use strict';

const VERSION = '1.0.0';

/* ================================================================ DATA */

const DEFAULT_ECON = { gas: 28, elec: 95, hours: 8000 };
const ECON_BOUNDS = { gas: [10, 80], elec: [40, 250], hours: [4000, 8760] };

const NAV = [
  { id: 'balance', num: '01', label: 'ENERGY BALANCE', title: 'Energy Balance' },
  { id: 'hotspots', num: '02', label: 'HOTSPOTS', title: 'Hotspots' },
  { id: 'opportunities', num: '03', label: 'OPPORTUNITIES', title: 'Opportunities' },
  { id: 'tracking', num: '04', label: 'TRACKING & M&V', title: 'Tracking & M&V' },
  { id: 'simulate', num: '05', label: 'SIMULATE', title: 'Simulate' },
  { id: 'benchmark', num: '06', label: 'BENCHMARK & CARBON', title: 'Benchmark & Carbon' },
  { id: 'report', num: '07', label: 'REPORTING', title: 'Reporting' },
  { id: 'connectors', num: '08', label: 'CONNECTORS', title: 'Connectors' },
  { id: 'control', num: '09', label: 'GOVERNED CONTROL', title: 'Governed Control' }
];
const ROUTE_ALIASES = { reporting: 'report', opps: 'opportunities', 'tracking-mv': 'tracking' };

const HOTSPOTS = [
  { id: 'hs1', rank: '01', name: 'Steam distribution & condensate', sys: 'STEAM', loss: 13.5, rec: 7.3, trend: '+0.8 MW',
    pdm: '9 of 47 acoustically monitored traps failed open · trend rising since Feb',
    desc: 'The steam network loses 13.5 MW between the boiler house and process users. Failed traps vent live steam, 612 m of distribution piping runs bare, and only 42% of condensate returns to the deaerator.',
    evidence: ['trap survey: 9 / 47 failed open · est. 3.8 MW', 'thermal scan: 34 bare segments, 612 m · est. 2.4 MW', 'condensate return 42% vs 70% design', 'header held at 9.5 barg vs 8.0 barg required'],
    opps: ['Steam trap repair program', 'Insulate distribution piping', 'Condensate return upgrade'] },
  { id: 'hs2', rank: '02', name: 'Boiler flue gas', sys: 'STEAM', loss: 11.5, rec: 4.1, trend: '+0.3 MW',
    pdm: null,
    desc: 'Boilers B-1 and B-2 reject 11.5 MW up the stack. Stack temperature and excess O₂ both sit well above what the duty requires; there is no economizer and air trim is manual.',
    evidence: ['stack temperature 218 °C vs 160 °C achievable', 'excess O₂ 4.8% vs 3.0% setpoint', 'no economizer on B-1 / B-2', 'load swings force conservative manual trim'],
    opps: ['Economizer retrofit B-1/B-2', 'O₂ trim control'] },
  { id: 'hs3', rank: '03', name: 'Furnace F-3 fouling', sys: 'DIRECT FIRED', loss: 7.1, rec: 1.6, trend: '−3.2 pts',
    pdm: 'Drift model flags convection-bank fouling signature on F-3 · confidence 0.87',
    desc: 'Furnace F-3 efficiency has drifted 3.2 points in 90 days. The drift model attributes it to convection-bank fouling — an equipment-health finding that is also an energy finding.',
    evidence: ['efficiency 78.1% vs 81.3% ninety days ago', 'bridge-wall temperature rising at constant duty', 'fuel gas to F-3 up 4.1% at flat throughput'],
    opps: ['F-3 cleaning + soot blowers'] },
  { id: 'hs4', rank: '04', name: 'Compressed air leaks & idle load', sys: 'ELECTRICAL', loss: 1.9, rec: 0.9, trend: '+90 kW',
    pdm: 'K-2 unloader valve degradation flagged — drives modulating idle losses',
    desc: 'Off-shift baseline shows 780 kW of compressed-air demand with no production — roughly 31% of supply. Pressure is held 0.8 bar above what any consumer needs.',
    evidence: ['off-shift baseline 780 kW ≈ 31% of supply', 'header 7.2 bar vs 6.4 bar required', '2 of 4 compressors in modulating idle'],
    opps: ['Leak repair + setpoint reduction'] },
  { id: 'hs5', rank: '05', name: 'Chiller plant efficiency', sys: 'ELECTRICAL', loss: 0.9, rec: 0.7, trend: '−0.4 COP',
    pdm: 'Condenser approach trend on CH-1 consistent with fouling',
    desc: 'Plant COP runs at 3.1 against a 4.5 design. Condenser approach on CH-1 points to fouling; chilled-water setpoint is 1.5 K colder than any load requires.',
    evidence: ['plant COP 3.1 vs 4.5 design', 'condenser approach 6.8 K on CH-1', 'CHW at 5.5 °C vs 7.0 °C required'],
    opps: ['Condenser cleaning + CHW reset'] },
  { id: 'hs6', rank: '06', name: 'Oversized & throttled pumps', sys: 'ELECTRICAL', loss: 1.6, rec: 0.8, trend: 'flat',
    pdm: null,
    desc: 'Twelve pumps run more than 30% valve-throttled; average motor load is 54% of rating. The cooling-water circuit has no variable-speed drives.',
    evidence: ['12 pumps > 30% valve-throttled', 'average motor load 54% of rating', 'no VSDs on cooling water circuit'],
    opps: ['VSD retrofit — cooling water'] }
];

const OPPORTUNITIES = [
  { id: 'op1', t: 'Steam trap repair program', hs: 'Steam distribution', mw: 3.8, carrier: 'gas', capex: 120, status: 'verified', conf: 'HIGH',
    sol: 'Replace the 9 failed traps, extend acoustic monitoring to all 47 critical traps, and move to a quarterly survey cycle owned by site maintenance. Phase 1 (2.1 MW) is implemented and verified; phase 2 covers the remaining population.',
    mv: 'IPMVP Option B · steam meter regression vs production · 90-day window · re-verify quarterly' },
  { id: 'op2', t: 'Insulate distribution piping', hs: 'Steam distribution', mw: 2.4, carrier: 'gas', capex: 410, status: 'implementing', conf: 'HIGH',
    sol: 'Insulate the 34 surveyed bare segments (612 m) plus valves and flanges with removable jackets. Sequenced by thermal-scan severity; no shutdown required.',
    mv: 'Option A · before/after surface-temperature survey + boiler fuel regression' },
  { id: 'op3', t: 'Economizer retrofit B-1/B-2', hs: 'Boiler flue gas', mw: 2.6, carrier: 'gas', capex: 1100, status: 'validated', conf: 'MED',
    sol: 'Add feedwater economizers to both boilers, targeting 160 °C stack temperature. Tie-in at next turnaround. Benefit bounded by twin simulation across the load duty cycle.',
    mv: 'Option B · stack temperature + fuel flow metering · 6-month verification' },
  { id: 'op4', t: 'O₂ trim control', hs: 'Boiler flue gas', mw: 1.5, carrier: 'gas', capex: 190, status: 'verified', conf: 'HIGH',
    sol: 'Closed-loop O₂ trim on both boilers using existing zirconia analyzers, with limits and rate clamps enforced by the governed write path. Operator approves the trim envelope once.',
    mv: 'Option B · stack O₂ + fuel flow · verified at 93% of expected' },
  { id: 'op5', t: 'Leak repair + setpoint reduction', hs: 'Compressed air', mw: 0.9, carrier: 'elec', capex: 65, status: 'verified', conf: 'HIGH',
    sol: 'Ultrasonic leak survey and tag-repair of top 60 leaks; reduce header from 7.2 to 6.4 bar in two steps with per-consumer verification.',
    mv: 'Option B · off-shift baseline test, monthly · verified at 117% of expected' },
  { id: 'op6', t: 'Condensate return upgrade', hs: 'Steam distribution', mw: 1.1, carrier: 'gas', capex: 520, status: 'approved', conf: 'MED',
    sol: 'Recover condensate from the east process block: two pump-trap stations and 400 m of return line, lifting return from 42% toward 70% design.',
    mv: 'Option B · makeup-water meter + deaerator energy balance' },
  { id: 'op7', t: 'F-3 cleaning + soot blowers', hs: 'Furnace F-3', mw: 1.6, carrier: 'gas', capex: 240, status: 'validated', conf: 'MED',
    sol: 'Clean the convection bank at the September window and fit retractable soot blowers so fouling is managed online instead of accumulating between turnarounds.',
    mv: 'Option B · furnace efficiency from fuel + duty · drift model watch' },
  { id: 'op8', t: 'Condenser cleaning + CHW reset', hs: 'Chiller plant', mw: 0.7, carrier: 'elec', capex: 90, status: 'identified', conf: 'MED',
    sol: 'Mechanically clean CH-1 condenser, then raise chilled-water setpoint 5.5 → 7.0 °C with load-based reset. COP recovery bounded by design curves.',
    mv: 'Option B · chiller kW/ton metering, 60-day window' },
  { id: 'op9', t: 'VSD retrofit — cooling water', hs: 'Throttled pumps', mw: 0.8, carrier: 'elec', capex: 310, status: 'identified', conf: 'MED',
    sol: 'Fit VSDs to the four cooling-water pumps and open throttle valves; control on header ΔP. Extendable to the wider throttled-pump fleet in a second phase.',
    mv: 'Option B · pump motor power metering vs flow' }
];

const STATUS = {
  identified: { l: 'IDENTIFIED', c: '#8A96A3' },
  validated: { l: 'VALIDATED', c: '#6AA5D8' },
  approved: { l: 'APPROVED', c: '#D9A441' },
  implementing: { l: 'IMPLEMENTING', c: '#E8833A' },
  verified: { l: 'SIMULATED VERIFIED', c: '#57B584' }
};

const LEVERS = [
  { k: 'hp', name: 'Steam header pressure', unit: 'barg', base: 9.5, min: 8.0, max: 9.5, step: 0.1, per: 0.55, dir: -1, carrier: 'gas', note: 'LOWER HEADER → LOWER DISTRIBUTION LOSS' },
  { k: 'o2', name: 'Boiler excess O₂', unit: '%', base: 4.8, min: 2.8, max: 4.8, step: 0.1, per: 0.85, dir: -1, carrier: 'gas', note: 'TIGHTER TRIM → LOWER FLUE LOSS' },
  { k: 'cap', name: 'Compressed air setpoint', unit: 'bar', base: 7.2, min: 6.2, max: 7.2, step: 0.1, per: 0.45, dir: -1, carrier: 'elec', note: 'LOWER PRESSURE → LOWER COMPRESSOR POWER' },
  { k: 'cond', name: 'Condensate return', unit: '%', base: 42, min: 42, max: 75, step: 1, per: 0.055, dir: 1, carrier: 'gas', note: 'HOTTER FEEDWATER → LOWER BOILER FUEL' }
];
const SIM_BASE = { hp: 9.5, o2: 4.8, cap: 7.2, cond: 42 };

const CONNECTORS = [
  { id: 'c1', name: 'DCS — OPC UA', vendor: 'Yokogawa CENTUM VP · dcs-gw-01', kind: 'DCS / SCADA', status: 'SIMULATED',
    points: '41,208 tags', fresh: '1.2 s', dir: 'READ · WRITES ONLY VIA GOVERNED PROXY',
    desc: 'Primary process data path. Subscriptions with per-tag deadband from the asset model; quality codes carried end-to-end; supervised reconnect with gap markers.',
    cfg: [['ENDPOINT', 'opc.tcp://dcs-gw-01:4840'], ['SECURITY', 'Basic256Sha256 · Sign&Encrypt'], ['AUTH', 'x.509 mTLS · cert rotation 90 d'], ['MODE', 'subscription · report-by-exception'], ['DEADBAND', 'per-tag, from asset model'], ['ZONE', 'L2 → L3 conduit']],
    mapped: 41208, total: 41850, health: 'uptime 99.97% · last gap 14 MAY 02:41–02:47 · marker emitted' },
  { id: 'c2', name: 'AVEVA PI', vendor: 'PI Web API · enterprise historian', kind: 'HISTORIAN', status: 'SIMULATED',
    points: '12,940 PI points', fresh: '4 s', dir: 'READ-ONLY · PI STAYS SYSTEM OF RECORD',
    desc: 'Read-only context from the enterprise historian: long history for baselining and state estimation. Three years backfilled at commissioning.',
    cfg: [['ENDPOINT', 'https://pi.nordhaven.local/piwebapi'], ['AUTH', 'kerberos service acct · read-only role'], ['MODE', 'stream updates + scheduled backfill'], ['BACKFILL', '3 years on commission'], ['ZONE', 'L3']],
    mapped: 12940, total: 13020, health: 'uptime 99.99% · no gaps 90 d' },
  { id: 'c3', name: 'Utility metering', vendor: '34 meters · 3 Modbus TCP gateways', kind: 'METERING', status: 'SIMULATED',
    points: '612 registers', fresh: '5 s', dir: 'READ-ONLY',
    desc: 'Fiscal and sub-metering for gas, electricity, steam and compressed air. Register maps come from meter templates; scaling and units normalized at ingest.',
    cfg: [['GATEWAYS', '3 × Modbus TCP'], ['POLL', '5 s · batched reads'], ['TEMPLATES', '12 meter types'], ['ZONE', 'L2']],
    mapped: 612, total: 612, health: 'uptime 99.9% · 2 stale meters flagged this month' },
  { id: 'c4', name: 'SAP S/4HANA', vendor: 'OData v4 · PM / PP / MM', kind: 'ERP', status: 'SIMULATED',
    points: 'orders · invoices · cost centers', fresh: 'nightly', dir: 'READ-ONLY EXTRACTION',
    desc: 'Maintenance and production context: PM work orders link measures to execution, PP orders drive the baseline model, MM invoices reconcile metered energy against billed.',
    cfg: [['INTERFACE', 'OData v4 · read-only'], ['SYNC', 'nightly 02:00 + on-demand'], ['OBJECTS', 'PM orders · PP orders · energy invoices'], ['MAPPING', 'cost centers → units'], ['ZONE', 'L4 · pulled via DMZ']],
    mapped: 118, total: 126, health: 'last sync 02:00 · 0 rejected rows' },
  { id: 'c5', name: 'MES production counts', vendor: 'REST · site MES', kind: 'MES', status: 'SIMULATED',
    points: 'throughput per unit', fresh: '15 min', dir: 'READ-ONLY',
    desc: 'Production per unit and product grade — the normalization variables behind every EnPI and the baseline regression.',
    cfg: [['INTERFACE', 'REST / JSON'], ['POLL', '15 min'], ['ZONE', 'L3']],
    mapped: 14, total: 14, health: 'uptime 99.8%' },
  { id: 'c6', name: 'Tariffs & invoices', vendor: 'SFTP CSV + day-ahead price API', kind: 'MARKET', status: 'SIMULATED WARNING',
    points: 'gas · power · CO₂ prices', fresh: '31 d', dir: 'READ-ONLY',
    desc: 'Monthly supplier invoices and day-ahead prices drive the economics on every screen. June invoice file has not arrived — values fall back to contract prices.',
    cfg: [['INVOICES', 'SFTP · CSV · monthly'], ['PRICES', 'day-ahead API · hourly'], ['FALLBACK', 'contract prices'], ['ZONE', 'DMZ inbound']],
    mapped: 3, total: 4, health: 'JUN invoice missing → flagged to finance owner' },
  { id: 'c7', name: 'Weather / degree days', vendor: 'met station NHV-02 + forecast API', kind: 'CONTEXT', status: 'SIMULATED',
    points: 'ambient · HDD/CDD · forecast', fresh: '1 h', dir: 'READ-ONLY',
    desc: 'Ambient normalization for the baseline model and benchmark comparisons.',
    cfg: [['SOURCE', 'station NHV-02 · forecast API'], ['POLL', 'hourly'], ['ZONE', 'DMZ inbound']],
    mapped: 6, total: 6, health: 'uptime 100% · 12 mo' },
  { id: 'c8', name: 'LIMS', vendor: 'lab quality data', kind: 'LAB', status: 'AVAILABLE',
    points: '—', fresh: '—', dir: 'READ-ONLY',
    desc: 'Not configured. Product quality data would tighten the baseline model where grade changes drive energy use.',
    cfg: [['STATUS', 'not configured'], ['CANDIDATE', 'SQL/ODBC extraction · nightly']],
    mapped: 0, total: 0, health: '—' },
  { id: 'c9', name: 'Building BMS', vendor: 'BACnet/IP', kind: 'BUILDINGS', status: 'AVAILABLE',
    points: '—', fresh: '—', dir: 'READ-ONLY',
    desc: 'Not configured. Covers the 2.5 MW buildings & lighting slice of the balance.',
    cfg: [['STATUS', 'not configured'], ['CANDIDATE', 'BACnet/IP · 1 min poll']],
    mapped: 0, total: 0, health: '—' }
];
const CONN_STATUS_COLOR = { SIMULATED: '#57B584', 'SIMULATED WARNING': '#D9A441', AVAILABLE: '#5F6B76' };
const CONN_CATALOG = ['OPC UA', 'OPC DA', 'MODBUS TCP/RTU', 'SIEMENS S7', 'BACNET/IP', 'MQTT SPARKPLUG B', 'IEC 60870-5', 'OSISOFT / AVEVA PI', 'ASPEN IP.21', 'HONEYWELL PHD', 'SAP ODATA', 'IBM MAXIMO', 'SQL / ODBC', 'REST / JSON', 'SFTP / CSV'];

const SOPS = [
  { id: 'sop1', code: 'SOP-EDGE-01', rev: '1.0', title: 'Variable-speed envelope adjustment', asset: 'FICTIONAL PUMP TRAIN', target: 'speed limit', current: '60%', requested: '58%', limit: '45–70% · max step 5%', risk: 'CONTROLLED', approvals: 2,
    why: 'Advisory identifies a stable low-load window. The operator selects the approved envelope; the PLC remains the final authority.',
    permissives: ['local control mode', 'equipment ready', 'minimum flow protected', 'E-stop healthy'] },
  { id: 'sop2', code: 'SOP-EDGE-02', rev: '1.0', title: 'Header setpoint step trial', asset: 'FICTIONAL UTILITY HEADER', target: 'pressure envelope', current: '66%', requested: '63%', limit: '55–75% · max step 3%', risk: 'CONTROLLED', approvals: 2,
    why: 'A bounded trial is proposed from the EMS. The human operator selects timing and SOP; process permissives are re-checked locally.',
    permissives: ['consumer pressure margin', 'backup unit available', 'rate clamp active', 'E-stop healthy'] },
  { id: 'sop3', code: 'SOP-EDGE-03', rev: '1.0', title: 'Thermal setpoint reset', asset: 'FICTIONAL THERMAL LOOP', target: 'temperature envelope', current: '52%', requested: '55%', limit: '45–65% · max step 3%', risk: 'CONTROLLED', approvals: 2,
    why: 'The recommendation is converted into a short-lived local request only after SOP selection and dual approval.',
    permissives: ['quality within limits', 'process window open', 'fallback controller healthy', 'E-stop healthy'] }
];

const TRACKING = {
  months: ['JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC', 'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN'],
  base: [107.2, 109.0, 101.6, 110.9, 112.7, 105.3, 103.4, 112.1, 114.6, 113.4, 109.6, 111.5],
  gap: [0.3, -0.4, 0.6, 0.2, 1.1, 1.8, 2.6, 3.3, 3.9, 4.4, 4.8, 5.1],
  programStart: 4,
  kpis: [
    { l: 'MODELED AVOIDED ENERGY', v: '27.0', u: 'GWh', sub: 'fictional NOV 25 → JUN 26', c: 'var(--grn)' },
    { l: 'MODELED ENERGY VALUE', v: '$1.03', u: 'M', sub: 'fictional blended $38 / MWh', c: 'var(--txt)' },
    { l: 'MODELED AVOIDED CARBON', v: '6.1', u: 'ktCO₂', sub: 'fictional baseline comparison', c: 'var(--txt)' },
    { l: 'MODELED PERFORMANCE', v: '−4.6', u: '%', sub: 'illustrative baseline delta', c: 'var(--acc)' }
  ],
  mvCards: [
    { t: 'Steam trap program · phase 1', exp: '2.10', ver: '2.02', pct: '96%', method: 'IPMVP Option B · steam meter regression vs production · implemented DEC · next review SEP' },
    { t: 'CA leak repair + setpoint', exp: '0.90', ver: '1.05', pct: '117%', method: 'Option B · off-shift baseline test, monthly · implemented JAN · sustained 5 months' },
    { t: 'Boiler O₂ trim', exp: '1.50', ver: '1.39', pct: '93%', method: 'Option B · stack O₂ + fuel flow · implemented MAR · trim envelope operator-approved' }
  ]
};

const BENCHMARK = {
  sites: [
    { n: 'Aalborg', raw: 2.96 },
    { n: 'Delfzijl', raw: 3.18 },
    { n: 'Nordhaven — this site', raw: 3.42, me: true },
    { n: 'Gdansk', raw: 3.71 }
  ],
  enpis: [
    { n: 'Site energy intensity', a: '3.42 GJ/t', t: '3.20 GJ/t', d: '+6.9%' },
    { n: 'Steam consumption', a: '412 kg/t', t: '380 kg/t', d: '+8.4%' },
    { n: 'Electricity intensity', a: '148 kWh/t', t: '139 kWh/t', d: '+6.5%' },
    { n: 'Compressed air', a: '31 Nm³/t', t: '24 Nm³/t', d: '+29%' },
    { n: 'Carbon intensity', a: '288 kgCO₂/t', t: '262 kgCO₂/t', d: '+9.9%' }
  ],
  emissions: { total: 295, scope1: 207, scope2: 88 }
};

const REPORT = {
  title: 'Energy Management Report — June 2026',
  stamp: 'FICTIONAL NORDHAVEN SCENARIO · GENERATED FROM EMBEDDED DEMO DATA · 01 JUL 2026',
  enpis: [
    { n: 'Site energy intensity (GJ/t)', b: '3.61', a: '3.42', d: '−5.3%' },
    { n: 'Steam consumption (kg/t)', b: '441', a: '412', d: '−6.6%' },
    { n: 'Electricity intensity (kWh/t)', b: '151', a: '148', d: '−2.0%' },
    { n: 'Carbon intensity (kgCO₂/t)', b: '305', a: '288', d: '−5.6%' }
  ],
  seu: 'Steam generation and distribution (63% of site input), direct-fired process heating (21%), and electric motor systems (7%) remain the significant energy uses. Steam distribution losses are the largest single controllable item and the subject of three active measures.',
  measures: 'Fictional demo scenario: three measures are marked verified (steam trap program, compressed-air leak repair, boiler O₂ trim), with <b>4.46 MW</b> modeled sustained savings, 27.0 GWh modeled avoided energy, and $1.03M modeled value. One measure is in implementation, one approved, and two in validation. Verification is an illustrative IPMVP Option C-style whole-facility regression, not a field result.',
  actions: 'Approve economizer retrofit for B-1/B-2 (payback 1.9 yr). Confirm furnace F-3 cleaning window with operations. Re-baseline site model after insulation completion (est. August).'
};

const DATA = { NAV, HOTSPOTS, OPPORTUNITIES, STATUS, LEVERS, SIM_BASE, CONNECTORS, CONN_CATALOG, SOPS, TRACKING, BENCHMARK, REPORT, DEFAULT_ECON };

/* ================================================================ STORE */

const store = (() => {
  const PREFIX = 'te-ems:v1:';
  const mem = new Map();
  let ls = null;
  try {
    const t = '__te_probe__';
    window.localStorage.setItem(t, '1');
    window.localStorage.removeItem(t);
    ls = window.localStorage;
  } catch (e) { ls = null; }

  return {
    prefix: PREFIX,
    get(key, fallback) {
      try {
        const raw = ls ? ls.getItem(PREFIX + key) : mem.get(PREFIX + key);
        if (raw === null || raw === undefined) return fallback;
        return JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      const raw = JSON.stringify(value);
      try { if (ls) { ls.setItem(PREFIX + key, raw); return; } } catch (e) { /* quota → memory */ }
      mem.set(PREFIX + key, raw);
    },
    remove(key) {
      try { if (ls) ls.removeItem(PREFIX + key); } catch (e) { /* noop */ }
      mem.delete(PREFIX + key);
    },
    clearAll() {
      if (ls) {
        const gone = [];
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (k && k.indexOf(PREFIX) === 0) gone.push(k);
        }
        gone.forEach(k => { try { ls.removeItem(k); } catch (e) { /* noop */ } });
      }
      mem.clear();
    }
  };
})();

/* ================================================================ CALC */

const num = v => (typeof v === 'number' && isFinite(v)) ? v : 0;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const calc = {
  econ() {
    const raw = store.get('econ', {}) || {};
    const out = {};
    for (const k of ['gas', 'elec', 'hours']) {
      const v = Number(raw[k]);
      out[k] = isFinite(v) ? clamp(v, ECON_BOUNDS[k][0], ECON_BOUNDS[k][1]) : DEFAULT_ECON[k];
    }
    return out;
  },
  usdYr(mw, carrier, econ) {
    const P = econ || calc.econ();
    return num(mw) * num(P.hours) * (carrier === 'elec' ? num(P.elec) : num(P.gas));
  },
  co2Yr(mw, carrier, econ) {
    const P = econ || calc.econ();
    return num(mw) * num(P.hours) * (carrier === 'elec' ? 0.45 : 0.202) / 1000; // ktCO2/yr
  },
  payback(capexK, usdYr) {
    if (!isFinite(capexK) || !isFinite(usdYr) || usdYr <= 0) return Infinity;
    return Math.max(0.1, capexK * 1000 / usdYr);
  },
  costRate(econ) {
    const P = econ || calc.econ();
    return 128 * num(P.gas) + 24.5 * num(P.elec); // $/h at current input mix
  },
  fmtUsd(v) {
    v = num(v);
    return v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : '$' + Math.round(v / 1e3) + 'k';
  },
  leverDelta(lever, value) {
    const d = (lever.dir < 0 ? lever.base - num(value) : num(value) - lever.base) * lever.per;
    return Math.max(0, d);
  },
  simImpact(sim, econ) {
    const P = econ || calc.econ();
    let gas = 0, elec = 0;
    const parts = LEVERS.map(lv => {
      const d = calc.leverDelta(lv, sim[lv.k]);
      if (lv.carrier === 'elec') elec += d; else gas += d;
      return { k: lv.k, name: lv.name, d };
    });
    return {
      gas, elec, parts,
      mw: gas + elec,
      usd: calc.usdYr(gas, 'gas', P) + calc.usdYr(elec, 'elec', P),
      co2: calc.co2Yr(gas, 'gas', P) + calc.co2Yr(elec, 'elec', P)
    };
  },
  measureRow(m, econ) {
    const P = econ || calc.econ();
    const usd = m.split
      ? calc.usdYr(m.split.gas, 'gas', P) + calc.usdYr(m.split.elec, 'elec', P)
      : calc.usdYr(m.mw, m.carrier, P);
    const co2 = m.split
      ? calc.co2Yr(m.split.gas, 'gas', P) + calc.co2Yr(m.split.elec, 'elec', P)
      : calc.co2Yr(m.mw, m.carrier, P);
    const pb = (m.capex === null || m.capex === undefined) ? null : calc.payback(m.capex, usd);
    return { usd, co2, payback: pb, gwh: m.mw * P.hours / 1000 };
  },
  allMeasures() {
    return OPPORTUNITIES.concat(store.get('recs', []));
  },
  portfolio(measures, econ) {
    const P = econ || calc.econ();
    const list = measures || calc.allMeasures();
    const byStatus = {};
    Object.keys(STATUS).forEach(k => { byStatus[k] = { n: 0, mw: 0 }; });
    let mw = 0, usd = 0, co2 = 0;
    list.forEach(m => {
      const r = calc.measureRow(m, P);
      mw += num(m.mw); usd += r.usd; co2 += r.co2;
      if (byStatus[m.status]) { byStatus[m.status].n += 1; byStatus[m.status].mw += num(m.mw); }
    });
    return { mw, usd, co2, byStatus, count: list.length };
  }
};

/* ================================================================ STATE + UTIL */

const state = {
  view: 'balance',
  hs: 'hs1',
  opp: 'op1',
  conn: 'c1',
  sop: 'sop1',
  sim: Object.assign({}, SIM_BASE),
  connTesting: null
};

const $ = sel => document.querySelector(sel);
const esc = s => String(s === null || s === undefined ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtInt = v => Math.round(v).toLocaleString('en-US');

function fmtStamp(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const M = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getDate())} ${M[d.getMonth()]} ${d.getFullYear()} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function toast(msg, kind) {
  const wrap = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ' ' + kind : '');
  el.setAttribute('data-test', 'toast');
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3800);
}

function screenHead(num, eyebrow, h1, metaHtml) {
  return `<div class="screen-head">
    <div>
      <div class="eyebrow">${num} · ${eyebrow}</div>
      <h1>${h1}</h1>
    </div>
    <div class="spacer"></div>
    ${metaHtml || ''}
  </div>`;
}

/* ================================================================ SANKEY GEOMETRY */

function sankeyGeom() {
  const N = [
    { id: 'gas', c: 0, v: 128, label: 'NATURAL GAS', color: '#E8833A' },
    { id: 'ele', c: 0, v: 24.5, label: 'GRID ELECTRICITY', color: '#6AA5D8' },
    { id: 'stm', c: 1, v: 96, label: 'STEAM SYSTEM', color: '#D9A441' },
    { id: 'dir', c: 1, v: 32, label: 'DIRECT-FIRED PROCESS', color: '#E8833A' },
    { id: 'mot', c: 1, v: 11, label: 'MOTORS & DRIVES', color: '#6AA5D8' },
    { id: 'ca', c: 1, v: 6.2, label: 'COMPRESSED AIR', color: '#6AA5D8' },
    { id: 'chw', c: 1, v: 4.8, label: 'CHILLED WATER', color: '#6AA5D8' },
    { id: 'lgt', c: 1, v: 2.5, label: 'BUILDINGS & LIGHTING', color: '#6AA5D8' },
    { id: 'use', c: 2, v: 112.3, label: 'USEFUL PROCESS ENERGY', color: '#57B584' },
    { id: 'svc', c: 2, v: 2.5, label: 'SITE SERVICES', color: '#8A96A3' },
    { id: 'flu', c: 2, v: 18.6, label: 'FLUE GAS LOSS', color: '#D95F5F', loss: 'hs2' },
    { id: 'sdl', c: 2, v: 13.5, label: 'STEAM DISTRIBUTION LOSS', color: '#D95F5F', loss: 'hs1' },
    { id: 'cal', c: 2, v: 1.9, label: 'AIR LEAKS & IDLE', color: '#D95F5F', loss: 'hs4' },
    { id: 'oth', c: 2, v: 3.7, label: 'OTHER LOSSES', color: '#D95F5F', loss: 'hs5' }
  ];
  const L = [
    ['gas', 'stm', 96], ['gas', 'dir', 32], ['ele', 'mot', 11], ['ele', 'ca', 6.2], ['ele', 'chw', 4.8], ['ele', 'lgt', 2.5],
    ['stm', 'use', 71], ['stm', 'flu', 11.5], ['stm', 'sdl', 13.5], ['dir', 'use', 24.9], ['dir', 'flu', 7.1],
    ['mot', 'use', 9.4], ['mot', 'oth', 1.6], ['ca', 'use', 3.1], ['ca', 'cal', 1.9], ['ca', 'oth', 1.2],
    ['chw', 'use', 3.9], ['chw', 'oth', 0.9], ['lgt', 'svc', 2.5]
  ];
  const H = 560, nw = 16, colX = [170, 480, 774];
  const scale = (H - 130) / 152.5, gap = 13;
  const byId = {};
  [0, 1, 2].forEach(c => {
    const col = N.filter(n => n.c === c);
    const totH = col.reduce((a, n) => a + n.v * scale, 0) + gap * (col.length - 1);
    let y = 30 + (H - 40 - totH) / 2;
    col.forEach(n => {
      n.x = colX[c]; n.y = y; n.h = Math.max(3, n.v * scale);
      n.so = n.y; n.ti = n.y;
      y += n.h + gap;
      byId[n.id] = n;
    });
  });
  const links = L.map(([s, t, v]) => {
    const a = byId[s], b = byId[t];
    const h = v * scale;
    const x0 = a.x + nw, x1 = b.x, sy = a.so, ty = b.ti;
    a.so += h; b.ti += h;
    const cx = (x0 + x1) / 2;
    const d = `M ${x0} ${sy} C ${cx} ${sy}, ${cx} ${ty}, ${x1} ${ty} L ${x1} ${ty + h} C ${cx} ${ty + h}, ${cx} ${sy + h}, ${x0} ${sy + h} Z`;
    return { d, color: a.color, tip: `${a.label} → ${b.label} · ${v.toFixed(1)} MW` };
  });
  const nodes = N.map(n => {
    const right = n.c > 0;
    const lx = right ? n.x + nw + 9 : n.x - 9;
    return {
      id: n.id, x: n.x, y: n.y, h: n.h, color: n.color, loss: n.loss || null,
      lxP: (lx / 960 * 100).toFixed(2) + '%',
      lyP: ((n.y + n.h / 2) / 560 * 100).toFixed(2) + '%',
      tf: right ? 'translate(0,-50%)' : 'translate(-100%,-50%)',
      ta: right ? 'left' : 'right',
      label: n.label,
      val: n.h >= 24 ? n.v.toFixed(1) + ' MW' : '',
      vc: n.loss ? '#D95F5F' : '#939EA9',
      tip: `${n.label} · ${n.v.toFixed(1)} MW`
    };
  });
  return { nodes, links };
}

/* ================================================================ RENDER — BALANCE */

function renderBalance(mount) {
  const P = calc.econ();
  const cost = calc.costRate(P);
  const kpis = [
    { l: 'TOTAL INPUT', v: '152.5', u: 'MW', sub: 'gas 128.0 · elec 24.5', c: 'var(--txt)' },
    { l: 'USEFUL ENERGY', v: '112.3', u: 'MW', sub: '73.6% of input', c: 'var(--grn)' },
    { l: 'TOTAL LOSSES', v: '37.7', u: 'MW', sub: '24.7% of input', c: 'var(--red)' },
    { l: 'COST RATE', v: '$' + (cost / 1000).toFixed(1) + 'k', u: '/h', sub: '≈ $' + (cost * P.hours / 1e6).toFixed(1) + 'M / yr', c: 'var(--txt)' },
    { l: 'RECOVERABLE', v: '15.4', u: 'MW', sub: '10.1% of input → the plan', c: 'var(--acc)' }
  ];
  const sk = sankeyGeom();
  const legend = [
    { c: '#E8833A', l: 'FUEL GAS' }, { c: '#6AA5D8', l: 'ELECTRICITY' }, { c: '#D9A441', l: 'STEAM' },
    { c: '#57B584', l: 'USEFUL' }, { c: '#D95F5F', l: 'LOSS' }
  ];
  const loop = ['MEASURE', 'LOCALIZE', 'PROPOSE', 'APPROVE', 'IMPLEMENT', 'VERIFY', 'RE-BASELINE'];

  mount.innerHTML = screenHead('01', 'ENERGY BALANCE', 'Where the energy goes.',
    `<div class="meta">FICTIONAL FIXTURE + MODEL · ILLUSTRATIVE CLOSURE 98.2%<br>STATIC EMBEDDED SNAPSHOT · NO DATA-PLANE CONNECTION</div>`) +
  `<div class="kpi-grid c5" data-test="bal-kpis">` +
    kpis.map(k => `<div class="kpi"><div class="l">${k.l}</div><div class="v" style="color:${k.c}" data-test="bal-kpi-v">${k.v}<span class="u">${k.u}</span></div><div class="sub">${k.sub}</div></div>`).join('') +
  `</div>
  <div class="panel sankey-wrap">
    <div class="sankey-scroll"><div class="sankey-box">
      <svg viewBox="0 0 960 560" data-test="sankey-svg">
        <text x="186" y="14" style="font-family:var(--mono);font-size:10px;fill:#5F6B76;letter-spacing:0.15em;text-anchor:end;">INPUT · 152.5 MW</text>
        <text x="480" y="14" style="font-family:var(--mono);font-size:10px;fill:#5F6B76;letter-spacing:0.15em;">CONVERSION &amp; DISTRIBUTION</text>
        <text x="774" y="14" style="font-family:var(--mono);font-size:10px;fill:#5F6B76;letter-spacing:0.15em;">END USE &amp; LOSS</text>
        ${sk.links.map(lk => `<path class="sankey-link" d="${lk.d}" fill="${lk.color}" data-test="sankey-link"><title>${esc(lk.tip)}</title></path>`).join('')}
        ${sk.nodes.map(nd => `<g ${nd.loss ? `data-hs="${nd.loss}" data-test="sankey-loss-${nd.loss}"` : `data-test="sankey-node-${nd.id}"`}>
          <rect x="${nd.x}" y="${nd.y}" width="16" height="${nd.h}" rx="2" fill="${nd.color}"><title>${esc(nd.tip)}</title></rect>
        </g>`).join('')}
      </svg>
      <div class="sankey-labels">
        ${sk.nodes.map(nd => `<div class="nlabel" style="left:${nd.lxP};top:${nd.lyP};transform:${nd.tf};text-align:${nd.ta};">
          <div class="nm">${nd.label}</div>
          ${nd.val ? `<div class="vl" style="color:${nd.vc}">${nd.val}</div>` : ''}
        </div>`).join('')}
      </div>
    </div></div>
    <div class="sankey-legend">
      ${legend.map(lg => `<span class="lg"><span class="sw" style="background:${lg.c}"></span>${lg.l}</span>`).join('')}
      <span style="flex:1"></span>
      <button class="link-btn loss-link" data-go="hotspots" data-test="open-hotspots-link">RED NODES ARE LOSSES — OPEN HOTSPOTS →</button>
    </div>
  </div>
  <div class="loop-strip" data-test="loop-strip">
    ${loop.map((l, i) => `<span style="display:flex;align-items:center;"><span class="st" style="color:${i === 0 ? 'var(--acc)' : 'var(--mut)'}">${l}</span>${i < loop.length - 1 ? '<span class="arrow">→</span>' : ''}</span>`).join('')}
    <span class="note">NOT AN AUDIT — A LOOP THE SITE RUNS ITSELF</span>
  </div>`;
}

/* ================================================================ RENDER — HOTSPOTS */

function renderHotspots(mount) {
  const sel = HOTSPOTS.find(h => h.id === state.hs) || HOTSPOTS[0];
  mount.innerHTML = screenHead('02', 'HOTSPOTS', 'Where to look first.',
    `<div class="meta">RANKED BY RECOVERABLE ENERGY<br>15.4 MW RECOVERABLE OF 37.7 MW LOST</div>`) +
  `<div class="md-grid">
    <div class="md-list" data-test="hs-list">
      ${HOTSPOTS.map(h => `<button class="md-card${h.id === sel.id ? ' selected' : ''}" data-hs-sel="${h.id}" data-test="hs-card-${h.id}">
        <div class="hs-row1">
          <span class="rank">${h.rank}</span>
          <span class="nm">${esc(h.name)}</span>
          <span class="rec">${h.rec.toFixed(1)} MW</span>
        </div>
        <div class="hs-row2">
          <span class="sev-track"><span class="sev-fill" style="display:block;width:${Math.round(h.rec / 7.3 * 100)}%"></span></span>
          <span class="sys">${h.sys}</span>
          <span class="pdm-dot">${h.pdm ? '●' : ''}</span>
        </div>
      </button>`).join('')}
      <div class="md-note">● = LINKED EQUIPMENT-HEALTH SIGNAL (PdM)</div>
    </div>
    <div class="md-detail" data-test="hs-detail">
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="font-size:18px;font-weight:600;flex:1;" data-test="hs-detail-name">${esc(sel.name)}</div>
        <span class="tag">${sel.sys}</span>
      </div>
      <div style="color:var(--body);font-size:13.5px;line-height:1.65;margin-top:10px;max-width:640px;">${esc(sel.desc)}</div>
      <div class="stat-tiles">
        <div class="stat-tile"><div class="l">CURRENT LOSS</div><div class="v">${sel.loss.toFixed(1)}<span class="u">MW</span></div></div>
        <div class="stat-tile"><div class="l">RECOVERABLE</div><div class="v" style="color:var(--acc)">${sel.rec.toFixed(1)}<span class="u">MW</span></div></div>
        <div class="stat-tile"><div class="l">90-DAY TREND</div><div class="v" style="color:var(--red)">${sel.trend}</div></div>
      </div>
      <div style="margin-top:18px;">
        <div class="sec-label">EVIDENCE</div>
        <div class="evidence-list" data-test="hs-evidence">
          ${sel.evidence.map(ev => `<div class="evidence-item">${esc(ev)}</div>`).join('')}
        </div>
      </div>
      ${sel.pdm ? `<div class="pdm-note" data-test="hs-pdm"><span class="k">EQUIPMENT HEALTH</span><span class="t">${esc(sel.pdm)}</span></div>` : ''}
      <div class="detail-footer">
        <span class="sec-label" style="margin:0;">LINKED MEASURES:</span>
        ${sel.opps.map(op => `<span class="mchip">${esc(op)}</span>`).join('')}
        <span style="flex:1"></span>
        <button class="link-btn" style="color:var(--acc);letter-spacing:0.08em;" data-go="opportunities" data-test="open-plan-link">OPEN THE PLAN →</button>
      </div>
    </div>
  </div>`;
}

/* ================================================================ RENDER — OPPORTUNITIES */

function recToMeasure(rec) {
  return {
    id: rec.id, t: rec.t, hs: 'Simulate · envelope', mw: rec.mw,
    split: { gas: rec.gas, elec: rec.elec },
    capex: null, status: 'identified', conf: 'MED',
    sol: rec.sol, mv: rec.mv, isRec: true
  };
}

function renderOpportunities(mount) {
  const P = calc.econ();
  const recs = store.get('recs', []).map(recToMeasure);
  const all = OPPORTUNITIES.concat(recs);
  const sel = all.find(o => o.id === state.opp) || all[0];
  const port = calc.portfolio(all, P);
  const head = ['MEASURE', 'STATUS', 'MW', 'GWh/YR', '$/YR', 'tCO₂/YR', 'CAPEX', 'PAYBACK', 'CONF'];

  mount.innerHTML = screenHead('03', 'OPPORTUNITIES', 'The plan — proposed, not prescribed.',
    `<div style="text-align:right;">
      <div style="font-size:21px;font-weight:600;color:var(--acc)" data-test="opp-totals">${port.mw.toFixed(1)} MW · ${calc.fmtUsd(port.usd)}/yr</div>
      <div class="meta" style="margin-top:4px;">${port.co2.toFixed(1)} ktCO₂/yr · DIRECTIONALLY VALIDATED</div>
    </div>`) +
  `<div class="pipe-grid" data-test="pipeline">
    ${Object.keys(STATUS).map(k => `<div class="pipe-card" style="border-top-color:${STATUS[k].c}">
      <div class="l" style="color:${STATUS[k].c}">${STATUS[k].l}</div>
      <div class="n" data-test="pipe-${k}">${port.byStatus[k].n}<span class="mw">${port.byStatus[k].mw.toFixed(1)} MW</span></div>
    </div>`).join('')}
  </div>
  <div class="panel opp-table">
    <div class="opp-cols opp-head">${head.map(hh => `<span>${hh}</span>`).join('')}</div>
    <div data-test="opp-rows">
    ${all.map(o => {
      const r = calc.measureRow(o, P);
      return `<button class="opp-cols opp-row${o.id === sel.id ? ' selected' : ''}" data-opp-sel="${o.id}" data-test="opp-row">
        <span><span class="t">${esc(o.t)}</span><span class="hs" style="display:block;">${esc(o.hs.toUpperCase())}${o.isRec ? ' · CREATED IN SIMULATE' : ''}</span></span>
        <span><span class="status-chip" style="color:${STATUS[o.status].c};border-color:${STATUS[o.status].c}">${STATUS[o.status].l}</span></span>
        <span class="num">${o.mw.toFixed(1)}</span>
        <span class="num" style="color:var(--mut)">${r.gwh.toFixed(1)}</span>
        <span class="num" style="color:var(--grn)" data-test="opp-usd">${calc.fmtUsd(r.usd)}</span>
        <span class="num" style="color:var(--mut)">${fmtInt(r.co2 * 1000)}</span>
        <span class="num" style="color:var(--mut)">${o.capex === null ? '—' : '$' + o.capex + 'k'}</span>
        <span class="num">${r.payback === null ? '—' : r.payback.toFixed(1) + ' yr'}</span>
        <span class="num" style="font-size:10px;color:${o.conf === 'HIGH' ? 'var(--grn)' : 'var(--amb)'}">${o.conf}</span>
      </button>`;
    }).join('')}
    </div>
  </div>
  <div class="panel opp-detail" data-test="opp-detail">
    <div>
      <div class="sol-label">PROPOSED SOLUTION — ${esc(sel.t.toUpperCase())}</div>
      <div class="sol" data-test="opp-sol">${esc(sel.sol)}</div>
      <div class="scope-note">SCOPE: DIRECTION + BOUNDS + EXPECTED BENEFIT. DETAILED ENGINEERING STAYS WITH THE SITE / EPC.</div>
    </div>
    <div>
      <div class="sec-label">M&amp;V PLAN</div>
      <div class="mv" data-test="opp-mv">${esc(sel.mv)}</div>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">
        <span class="tag">HOTSPOT: ${esc(sel.hs.toUpperCase())}</span>
        <span class="tag">CARRIER: ${sel.split ? 'GAS + ELECTRICITY' : (sel.carrier === 'elec' ? 'ELECTRICITY' : 'FUEL GAS')}</span>
      </div>
    </div>
  </div>`;
}

/* ================================================================ RENDER — TRACKING */

function renderTracking(mount) {
  const T = TRACKING;
  const act = T.base.map((b, i) => +(b - T.gap[i]).toFixed(1));
  const x = i => 54 + i * (760 / 11);
  const ymin = 94, ymax = 118;
  const y = v => 18 + (ymax - v) / (ymax - ymin) * 194;
  const basePts = T.base.map((v, i) => `${x(i)},${y(v).toFixed(1)}`).join(' ');
  const actPts = act.map((v, i) => `${x(i)},${y(v).toFixed(1)}`).join(' ');
  const bars = T.months.map((m, i) => i >= T.programStart ? { x: x(i) - 8, h: Math.max(2, T.gap[i] * 9), tip: `${m} · ${T.gap[i].toFixed(1)} GWh avoided` } : null).filter(Boolean);
  const ticks = [95, 100, 105, 110, 115];

  mount.innerHTML = screenHead('04', 'TRACKING &amp; M&amp;V', 'Is it sticking?',
    `<div class="meta">FICTIONAL MODEL: REGRESSION ON PRODUCTION + DEGREE DAYS · R² 0.93<br>ILLUSTRATIVE RE-BASELINING AFTER EACH MODELED MEASURE</div>`) +
  `<div class="kpi-grid c4" data-test="trk-kpis">
    ${T.kpis.map(k => `<div class="kpi"><div class="l">${k.l}</div><div class="v" style="color:${k.c}" data-test="trk-kpi-v">${k.v}<span class="u">${k.u}</span></div><div class="sub">${k.sub}</div></div>`).join('')}
  </div>
  <div class="panel chart-panel">
    <div class="chart-legend">
      <span class="t">SITE ENERGY · GWh / MONTH</span>
      <span style="flex:1"></span>
      <span class="lg"><span style="width:16px;height:0;border-top:2px dashed var(--dim);display:inline-block;"></span>BASELINE MODEL</span>
      <span class="lg"><span style="width:16px;height:2px;background:var(--acc);display:inline-block;"></span>SIMULATED METERED</span>
      <span class="lg"><span style="width:10px;height:10px;background:#2A3B33;border:1px solid var(--grn);display:inline-block;"></span>AVOIDED</span>
    </div>
    <div class="chart-box">
      <svg viewBox="0 0 840 250" data-test="trk-svg">
        ${ticks.map(v => `<line x1="44" x2="824" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#1E252C" stroke-width="1"></line>`).join('')}
        <line x1="${x(T.programStart) - 12}" x2="${x(T.programStart) - 12}" y1="18" y2="212" stroke="#57B584" stroke-width="1" stroke-dasharray="3 4"></line>
        <text x="${x(T.programStart) - 4}" y="28" style="font-family:var(--mono);font-size:9px;fill:#57B584;letter-spacing:0.1em;">PROGRAM START</text>
        ${bars.map(b => `<rect data-test="trk-bar" x="${b.x}" y="${212 - b.h}" width="16" height="${b.h}" fill="#2A3B33" stroke="#3A5546" stroke-width="1"><title>${esc(b.tip)}</title></rect>`).join('')}
        <polyline points="${basePts}" fill="none" stroke="#5F6B76" stroke-width="1.6" stroke-dasharray="5 4"></polyline>
        <polyline points="${actPts}" fill="none" stroke="#E8833A" stroke-width="2"></polyline>
        ${act.map((v, i) => `<circle data-test="trk-dot" cx="${x(i)}" cy="${y(v).toFixed(1)}" r="3" fill="#E8833A"><title>${T.months[i]} · actual ${v.toFixed(1)} GWh · baseline ${T.base[i].toFixed(1)} GWh</title></circle>`).join('')}
      </svg>
      <div class="chart-overlay">
        ${ticks.map(v => `<div class="ytick" style="top:${(y(v) / 250 * 100).toFixed(2)}%">${v}</div>`).join('')}
        ${T.months.map((m, i) => `<div class="xtick" style="left:${(x(i) / 840 * 100).toFixed(2)}%">${m}</div>`).join('')}
      </div>
    </div>
  </div>
  <div class="mv-grid" data-test="mv-cards">
    ${T.mvCards.map(c => `<div class="mv-card">
      <div class="head"><span class="t">${esc(c.t)}</span><span class="verified-chip">MODELED RESULT</span></div>
      <div class="nums">
        <div><div class="l">EXPECTED</div><div class="v">${c.exp} MW</div></div>
        <div><div class="l">MODELED</div><div class="v" style="color:var(--grn)">${c.ver} MW</div></div>
        <div><div class="l">REALIZATION</div><div class="v" data-test="mv-pct">${c.pct}</div></div>
      </div>
      <div class="method">${esc(c.method)}</div>
    </div>`).join('')}
  </div>`;
}

/* ================================================================ RENDER — SIMULATE */

function simCreateActive() { return calc.simImpact(state.sim).mw > 0.005; }

function renderSimulate(mount) {
  const imp = calc.simImpact(state.sim);
  mount.innerHTML = screenHead('05', 'SIMULATE', 'What-if, on the unit twin.',
    `<div class="meta">FORWARD-SIM ON THE PLANT MODEL · NO WRITE PATH FROM THIS SCREEN<br>MOVES BECOME RECOMMENDATIONS → OPERATOR APPROVAL → GOVERNED WRITE</div>`) +
  `<div class="sim-grid">
    <div class="lever-grid" data-test="levers">
      ${LEVERS.map(lv => {
        const val = state.sim[lv.k];
        const d = calc.leverDelta(lv, val);
        return `<div class="lever-card" data-test="lever-${lv.k}">
          <div class="head">
            <span class="nm">${esc(lv.name)}</span>
            <span class="delta" data-sim-delta="${lv.k}" style="color:${d > 0.005 ? 'var(--grn)' : 'var(--dim)'}">${d > 0.005 ? '−' + d.toFixed(2) + ' MW' : '— MW'}</span>
          </div>
          <div class="note">${lv.note}</div>
          <input type="range" min="${lv.min}" max="${lv.max}" step="${lv.step}" value="${val}" data-lever="${lv.k}" data-test="slider-${lv.k}">
          <div class="vals">
            <span class="now">NOW ${lv.base} ${lv.unit}</span>
            <span class="prop" data-sim-prop="${lv.k}">PROPOSED ${lv.step < 1 ? Number(val).toFixed(1) : val} ${lv.unit}</span>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="impact-card" data-test="impact-card">
      <div class="l">COMBINED IMPACT</div>
      <div class="big"><span id="sim-mw" data-test="sim-mw">${imp.mw.toFixed(2)}</span><span class="u">MW</span></div>
      <div class="duo">
        <div><div class="l2">VALUE</div><div class="v2" style="color:var(--grn)"><span id="sim-usd" data-test="sim-usd">${calc.fmtUsd(imp.usd)}</span>/yr</div></div>
        <div><div class="l2">CARBON</div><div class="v2"><span id="sim-co2" data-test="sim-co2">${imp.co2.toFixed(1)}</span> kt/yr</div></div>
      </div>
      <div class="impact-break" data-test="sim-break">
        ${imp.parts.map(p => {
          const maxD = Math.max(0.01, ...imp.parts.map(q => q.d));
          return `<div class="row">
            <span class="bl">${esc(p.name.toUpperCase().slice(0, 22))}</span>
            <span class="track"><span class="fill" data-sim-bar="${p.k}" style="display:block;width:${Math.round(p.d / maxD * 100)}%"></span></span>
            <span class="bv" data-sim-barv="${p.k}">${p.d > 0.005 ? p.d.toFixed(2) + ' MW' : '—'}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="advisory">ADVISORY ONLY. EVERY MOVE IS CLAMPED BY LIMITS, CHECKED AGAINST PLANT STATE, AND REQUIRES OPERATOR APPROVAL THROUGH THE GOVERNED WRITE PATH.</div>
      <div class="sim-actions">
        <button class="btn reset" data-action="sim-reset" data-test="sim-reset">RESET</button>
        <button class="btn primary create" data-action="sim-create" data-test="sim-create" data-inactive="${simCreateActive() ? 'false' : 'true'}">CREATE RECOMMENDATION →</button>
      </div>
    </div>
  </div>`;
}

function updateSimDynamic() {
  const imp = calc.simImpact(state.sim);
  const maxD = Math.max(0.01, ...imp.parts.map(p => p.d));
  imp.parts.forEach(p => {
    const lv = LEVERS.find(l => l.k === p.k);
    const val = state.sim[p.k];
    const deltaEl = document.querySelector(`[data-sim-delta="${p.k}"]`);
    if (deltaEl) {
      deltaEl.textContent = p.d > 0.005 ? '−' + p.d.toFixed(2) + ' MW' : '— MW';
      deltaEl.style.color = p.d > 0.005 ? 'var(--grn)' : 'var(--dim)';
    }
    const propEl = document.querySelector(`[data-sim-prop="${p.k}"]`);
    if (propEl) propEl.textContent = `PROPOSED ${lv.step < 1 ? Number(val).toFixed(1) : val} ${lv.unit}`;
    const barEl = document.querySelector(`[data-sim-bar="${p.k}"]`);
    if (barEl) barEl.style.width = Math.round(p.d / maxD * 100) + '%';
    const barvEl = document.querySelector(`[data-sim-barv="${p.k}"]`);
    if (barvEl) barvEl.textContent = p.d > 0.005 ? p.d.toFixed(2) + ' MW' : '—';
  });
  const mwEl = $('#sim-mw'), usdEl = $('#sim-usd'), co2El = $('#sim-co2');
  if (mwEl) mwEl.textContent = imp.mw.toFixed(2);
  if (usdEl) usdEl.textContent = calc.fmtUsd(imp.usd);
  if (co2El) co2El.textContent = imp.co2.toFixed(1);
  const createBtn = document.querySelector('[data-test="sim-create"]');
  if (createBtn) createBtn.setAttribute('data-inactive', simCreateActive() ? 'false' : 'true');
}

function createRecommendation() {
  const imp = calc.simImpact(state.sim);
  if (imp.mw <= 0.005) {
    toast('MOVE A LEVER FIRST — all levers are at current plant values; there is nothing to recommend.', 'warn');
    return;
  }
  const recs = store.get('recs', []);
  const moves = LEVERS
    .filter(lv => calc.leverDelta(lv, state.sim[lv.k]) > 0.005)
    .map(lv => `${lv.name} ${lv.base} → ${lv.step < 1 ? Number(state.sim[lv.k]).toFixed(1) : state.sim[lv.k]} ${lv.unit}`);
  const n = recs.length + 1;
  const rec = {
    id: 'rec-' + Date.now(),
    t: 'Envelope change ' + String(n).padStart(2, '0'),
    mw: +imp.mw.toFixed(2), gas: +imp.gas.toFixed(3), elec: +imp.elec.toFixed(3),
    levers: Object.assign({}, state.sim),
    at: new Date().toISOString(),
    sol: 'Operator-approved setpoint package from the unit twin: ' + moves.join(' · ') +
      `. Expected ${imp.mw.toFixed(2)} MW (gas ${imp.gas.toFixed(2)}, elec ${imp.elec.toFixed(2)}). Advisory only — every move is clamped by limits and applied through the governed write path after operator approval.`,
    mv: 'IPMVP Option C · whole-facility regression vs adjusted baseline · 90-day verification window, then re-baseline.'
  };
  recs.push(rec);
  store.set('recs', recs);
  state.opp = rec.id;
  toast(`RECOMMENDATION CREATED — "${rec.t}" (${imp.mw.toFixed(2)} MW) added to the plan as IDENTIFIED.`, 'ok');
}

/* ================================================================ RENDER — BENCHMARK */

function renderBenchmark(mount) {
  const B = BENCHMARK;
  const port = calc.portfolio();
  const redPct = (port.co2 / B.emissions.total * 100).toFixed(1);
  mount.innerHTML = screenHead('06', 'BENCHMARK &amp; CARBON', 'Against peers. Against physics.',
    `<div class="meta">NORMALIZED BY PRODUCT MIX + AMBIENT<br>BEST QUARTILE (SECTOR): 2.90 GJ/t</div>`) +
  `<div class="bm-grid">
    <div class="panel bm-panel">
      <div class="sec-label" style="margin-bottom:16px;">ENERGY INTENSITY ACROSS SITES · GJ / t PRODUCT</div>
      <div class="bm-sites" data-test="bm-sites">
        ${B.sites.map(s => `<div class="bm-site${s.me ? ' me' : ''}" data-test="bm-site${s.me ? '-me' : ''}">
          <div class="head"><span class="nm">${esc(s.n)}</span><span class="v">${s.raw.toFixed(2)} GJ/t</span></div>
          <div class="bm-track"><div class="bm-fill" style="width:${Math.round(s.raw / 3.9 * 100)}%"></div></div>
        </div>`).join('')}
      </div>
      <div class="bm-note">CLOSING TO BEST QUARTILE ≈ 23.4 GWh/yr AT CURRENT THROUGHPUT</div>
    </div>
    <div class="panel bm-panel">
      <div class="sec-label" style="margin-bottom:12px;">SITE EnPIs · THIS MONTH VS TARGET</div>
      <div data-test="bm-enpis">
        ${B.enpis.map(e => `<div class="enpi-row">
          <span class="n">${esc(e.n)}</span>
          <span class="a">${e.a}</span>
          <span class="t">${e.t}</span>
          <span class="d" style="color:var(--red)">${e.d}</span>
        </div>`).join('')}
      </div>
      <div class="enpi-key">FICTIONAL SCENARIO · TARGET · GAP</div>
    </div>
  </div>
  <div class="panel carbon-panel" data-test="carbon-panel">
    <div>
      <div class="l">ANNUAL EMISSIONS</div>
      <div class="v">${B.emissions.total}<span class="u">ktCO₂e</span></div>
    </div>
    <div style="grid-column:span 2;">
      <div class="scope-bar">
        <div style="width:${Math.round(B.emissions.scope1 / B.emissions.total * 100)}%;background:var(--acc);"></div>
        <div style="width:${Math.round(B.emissions.scope2 / B.emissions.total * 100)}%;background:var(--blu);"></div>
      </div>
      <div class="scope-legend">
        <span>SCOPE 1 · ${B.emissions.scope1} kt (FUEL GAS)</span>
        <span>SCOPE 2 · ${B.emissions.scope2} kt (GRID)</span>
      </div>
    </div>
    <div>
      <div class="l">IDENTIFIED REDUCTION</div>
      <div class="v" style="color:var(--grn)" data-test="bm-reduction">−${port.co2.toFixed(1)}<span class="u">kt · ${redPct}%</span></div>
    </div>
  </div>`;
}

/* ================================================================ RENDER — REPORTING */

function renderReport(mount) {
  const R = REPORT;
  const review = store.get('report', { review: false });
  mount.innerHTML = screenHead('07', 'REPORTING', 'The month, signed off.',
    `<div class="report-actions">
      ${review.review ? `<span class="review-chip" data-test="review-chip">IN REVIEW · ${fmtStamp(review.at)}</span>` : ''}
      <button class="btn" data-action="send-review" data-test="send-review">SEND TO REVIEW</button>
      <button class="btn primary" data-action="export-pdf" data-test="export-pdf">EXPORT PDF</button>
    </div>`) +
  `<div class="report-sheet" data-test="report-sheet">
    <div class="masthead">
      <div class="brand">TRANSIENT ENERGY</div>
      <div class="iso">ISO 50001 · CLAUSE 9.1 · MANAGEMENT REVIEW INPUT</div>
    </div>
    <h2>${R.title}</h2>
    <div class="stamp">${R.stamp}</div>
    <div class="sec">1 · ENERGY PERFORMANCE INDICATORS</div>
    <div class="rpt-table">
      <div class="rpt-cols rpt-head"><span>EnPI</span><span>BASELINE</span><span>SCENARIO</span><span>Δ</span></div>
      ${R.enpis.map(r => `<div class="rpt-cols rpt-row" data-test="rpt-enpi">
        <span>${esc(r.n)}</span>
        <span class="m">${r.b}</span>
        <span class="m">${r.a}</span>
        <span class="m" style="color:#1E7A4E">${r.d}</span>
      </div>`).join('')}
    </div>
    <div class="sec">2 · SIGNIFICANT ENERGY USES</div>
    <div class="prose">${R.seu}</div>
    <div class="sec">3 · FICTIONAL MEASURES &amp; MODELED OUTCOMES</div>
    <div class="prose">${R.measures}</div>
    <div class="sec">4 · NEXT REVIEW ACTIONS</div>
    <div class="prose">${R.actions}</div>
    <div class="sig-grid">
      <div class="sig" data-test="sig">ENERGY MANAGER</div>
      <div class="sig" data-test="sig">OPERATIONS DIRECTOR</div>
    </div>
  </div>`;
}

function sendToReview() {
  const cur = store.get('report', { review: false });
  if (cur.review) {
    toast(`ALREADY IN REVIEW since ${fmtStamp(cur.at)} — no duplicate created.`, 'warn');
    return;
  }
  store.set('report', { review: true, at: new Date().toISOString() });
  toast('SENT TO REVIEW — June report routed to the Operations Director (simulated).', 'ok');
  renderAll();
}

function exportPdf() {
  document.body.classList.add('printing-report');
  try { window.print(); } finally {
    setTimeout(() => document.body.classList.remove('printing-report'), 400);
  }
}

/* ================================================================ RENDER — CONNECTORS */

function renderConnectors(mount) {
  const sel = CONNECTORS.find(c => c.id === state.conn) || CONNECTORS[0];
  const sc = CONN_STATUS_COLOR[sel.status];
  const tests = store.get('connTests', {});
  const last = tests[sel.id];
  const mapPct = sel.total ? Math.round(sel.mapped / sel.total * 100) : 0;
  const unmapped = sel.total - sel.mapped;
  const configured = sel.status !== 'AVAILABLE';
  const testing = state.connTesting === sel.id;

  mount.innerHTML = screenHead('08', 'CONNECTORS', 'Where the data comes from.',
    `<div class="meta">EVERY SOURCE LANDS IN THE ASSET MODEL FIRST — NAMES ARE CANONICAL,<br>THE BUS NEVER SEES VENDOR PATH STRINGS · AGGREGATES ONLY CROSS THE DMZ</div>`) +
  `<div class="md-grid">
    <div class="md-list" data-test="conn-list">
      ${CONNECTORS.map(c => `<button class="md-card${c.id === sel.id ? ' selected' : ''}" data-conn-sel="${c.id}" data-test="conn-card-${c.id}">
        <div class="conn-row1">
          <span class="sdot" style="background:${CONN_STATUS_COLOR[c.status]}" data-test="conn-dot-${c.id}"></span>
          <span class="nm">${esc(c.name)}</span>
          <span class="st" style="color:${CONN_STATUS_COLOR[c.status]}">${c.status}</span>
        </div>
        <div class="conn-row2">
          <span class="kind">${c.kind}</span>
          <span class="pts">${esc(c.points)}</span>
          <span class="fresh">${c.fresh === '—' ? '' : 'fresh ' + c.fresh}</span>
        </div>
      </button>`).join('')}
    </div>
    <div class="md-detail" data-test="conn-detail">
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="flex:1;">
          <div style="font-size:18px;font-weight:600;" data-test="conn-detail-name">${esc(sel.name)}</div>
          <div style="font-family:var(--mono);font-size:10.5px;color:var(--dim);margin-top:4px;">${esc(sel.vendor)}</div>
        </div>
        <span class="status-chip" style="color:${sc};border-color:${sc}" data-test="conn-status-chip">${sel.status}</span>
      </div>
      <div style="color:var(--body);font-size:13.5px;line-height:1.65;margin-top:12px;max-width:640px;">${esc(sel.desc)}</div>
      <div class="dir-banner">DATA DIRECTION · ${esc(sel.dir)}</div>
      <div style="margin-top:18px;">
        <div class="sec-label">CONFIGURATION</div>
        <div class="cfg-grid">
          ${sel.cfg.map(([k, v]) => `<div class="cfg-item"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}
        </div>
      </div>
      ${sel.total > 0 ? `<div style="margin-top:16px;">
        <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:7px;">
          <span class="sec-label" style="margin:0;flex:1;">ASSET MODEL MAPPING</span>
          <span style="font-family:var(--mono);font-size:9.5px;color:${unmapped > 0 ? 'var(--amb)' : 'var(--grn)'}" data-test="conn-unmapped">${unmapped > 0 ? fmtInt(unmapped) + ' UNMAPPED → REVIEW' : 'FULLY MAPPED'}</span>
        </div>
        <div class="map-track"><div class="map-fill" style="width:${mapPct}%"></div></div>
        <div style="font-family:var(--mono);font-size:10px;color:var(--dim);margin-top:6px;">${fmtInt(sel.mapped)} / ${fmtInt(sel.total)} mapped to asset model</div>
      </div>` : ''}
      ${last ? `<div class="test-result ${last.ok ? 'ok' : 'warn'}" data-test="test-result">LAST TEST · ${fmtStamp(last.at)} · ${esc(last.msg)}</div>` : ''}
      <div class="detail-footer">
        <span class="sec-label" style="margin:0;">HEALTH:</span>
        <span style="font-family:var(--mono);font-size:10.5px;color:var(--body);flex:1;">${esc(sel.health)}</span>
        <button class="btn" data-action="conn-test" data-test="conn-test" ${configured ? '' : 'disabled title="Not configured — nothing to simulate"'}>${testing ? 'SIMULATING…' : 'RUN FIXTURE CHECK'}</button>
        <button class="btn" data-action="conn-map" data-test="conn-map">EDIT MAPPING</button>
      </div>
    </div>
  </div>
  <div class="panel2 catalog">
    <div class="head">
      <span class="t">CONNECTOR CATALOG</span>
      <span class="s">— same envelope, quality codes and gap semantics regardless of source</span>
    </div>
    <div class="chips" data-test="conn-catalog">${CONN_CATALOG.map(ct => `<span>${ct}</span>`).join('')}</div>
  </div>`;
}

/* ================================================================ RENDER — GOVERNED CONTROL */

function renderControl(mount) {
  const sop = SOPS.find(item => item.id === state.sop) || SOPS[0];
  const runs = store.get('controlRuns', []) || [];
  mount.innerHTML = screenHead('09', 'GOVERNED CONTROL', 'Human-selected SOP. Local interlocks. Verified readback.',
    `<div class="meta">FICTIONAL SIMULATION ONLY · CLOUD RECOMMENDATIONS CANNOT REACH DRIVERS<br>PLC AND HARDWIRED INTERLOCKS REMAIN AUTHORITATIVE</div>`) +
  `<div class="control-boundary" data-test="control-boundary">
    <span>LOCAL OPERATOR CONSOLE</span><span>DUAL APPROVAL</span><span>30 s REQUEST TTL</span><span>NO CLOUD-TO-ACTUATOR PATH</span>
  </div>
  <div class="control-flow" data-test="control-flow">
    <div class="flow-zone"><b>FIELD</b><span>meters · sensors · PLC</span></div><i>→</i>
    <div class="flow-zone"><b>EDGE READ</b><span>OPC UA · Modbus · S7 adapters</span></div><i>→</i>
    <div class="flow-zone"><b>INDUSTRIAL PC</b><span>bus · historian · EMS</span></div><i>→</i>
    <div class="flow-zone cloud"><b>CLOUD</b><span>outbound telemetry only</span></div>
  </div>
  <div class="command-flow" data-test="command-flow">
    <span>EMS RECOMMENDATION</span><i>→</i><span>OPERATOR SELECTS SOP</span><i>→</i><span>EDGE POLICY</span><i>→</i><span>PLC INTERLOCK RE-CHECK</span><i>→</i><span>PREPARE · COMMIT · READBACK</span>
  </div>
  <div class="md-grid control-grid">
    <div class="md-list" data-test="sop-list">
      ${SOPS.map(item => `<button class="md-card${item.id === sop.id ? ' selected' : ''}" data-sop-sel="${item.id}" data-test="sop-card-${item.id}">
        <div class="conn-row1"><span class="nm">${esc(item.title)}</span><span class="st" style="color:var(--amb)">${item.risk}</span></div>
        <div class="conn-row2"><span class="kind">${item.code} · REV ${item.rev}</span><span class="pts">${esc(item.asset)}</span></div>
      </button>`).join('')}
    </div>
    <div class="md-detail" data-test="sop-detail">
      <div style="display:flex;gap:12px;align-items:flex-start;">
        <div style="flex:1;"><div class="sec-label">OPERATOR-SELECTED PROCEDURE</div><h2 class="control-title" data-test="sop-title">${esc(sop.title)}</h2></div>
        <span class="status-chip" style="color:var(--amb);border-color:var(--amb)">SIMULATION</span>
      </div>
      <p class="control-copy">${esc(sop.why)}</p>
      <div class="cfg-grid">
        <div class="cfg-item"><span class="k">ASSET CLASS</span><span class="v">${esc(sop.asset)}</span></div>
        <div class="cfg-item"><span class="k">TARGET</span><span class="v">${esc(sop.target)}</span></div>
        <div class="cfg-item"><span class="k">CURRENT</span><span class="v">${esc(sop.current)}</span></div>
        <div class="cfg-item"><span class="k">REQUEST</span><span class="v">${esc(sop.requested)}</span></div>
        <div class="cfg-item"><span class="k">SOP LIMIT</span><span class="v">${esc(sop.limit)}</span></div>
        <div class="cfg-item"><span class="k">APPROVALS</span><span class="v">${sop.approvals} independent local roles</span></div>
      </div>
      <div class="sec-label" style="margin-top:18px;">PLC-SIDE PERMISSIVES — RE-CHECKED AT PREPARE</div>
      <div class="permissive-grid" data-test="sop-permissives">${sop.permissives.map(item => `<span>✓ ${esc(item)}</span>`).join('')}</div>
      <div class="detail-footer">
        <span class="control-warning">A software check never replaces a hardwired or PLC interlock.</span>
        <button class="btn primary" data-action="control-review" data-test="control-review">REVIEW SOP FIXTURE →</button>
      </div>
    </div>
  </div>
  <div class="panel2 control-audit" data-test="control-audit">
    <div class="sec-label">SIMULATED AUDIT RECEIPTS</div>
    ${runs.length ? runs.slice(-3).reverse().map(run => `<div class="audit-row" data-test="control-run"><span>${esc(run.sop)}</span><span>${fmtStamp(run.at)}</span><span>${run.stages.join(' → ')}</span><b>SIMULATED VERIFIED</b></div>`).join('') : '<div class="empty-audit">No fixture run yet. Reviewing an SOP does not contact a device or cloud endpoint.</div>'}
  </div>`;
}

function openControlModal() {
  const sop = SOPS.find(item => item.id === state.sop) || SOPS[0];
  $('#modal').innerHTML = `
    <div class="head"><span class="t">LOCAL SOP REVIEW — ${sop.code} REV ${sop.rev}</span><button class="btn" data-action="modal-close" data-test="modal-close">CLOSE</button></div>
    <div class="control-modal-boundary">FIXTURE ONLY · no endpoint, credential, PLC, or actuator will be contacted</div>
    <div class="approval-step"><b>1 · OPERATOR SELECTION</b><span>${esc(sop.title)} · ${esc(sop.requested)}</span></div>
    <div class="approval-step"><b>2 · INDEPENDENT APPROVALS</b><span>fictional operator + fictional supervisor</span></div>
    <div class="approval-step"><b>3 · EDGE POLICY</b><span>SOP digest · expiry · step/range · fresh mirrored permissives</span></div>
    <div class="approval-step"><b>4 · PLC AUTHORITY</b><span>prepare re-check · commit · acknowledgement · readback</span></div>
    <div class="modal-actions"><button class="btn" data-action="modal-close">CANCEL</button><button class="btn primary" data-action="control-execute" data-test="control-execute">RUN SIMULATED APPROVAL</button></div>
    <div class="foot-note">The public reference includes no production write driver. Site-control mode rejects the bundled simulator.</div>`;
  $('#modal-overlay').classList.add('open');
}

function runControlFixture() {
  const sop = SOPS.find(item => item.id === state.sop) || SOPS[0];
  const runs = store.get('controlRuns', []) || [];
  runs.push({
    id: 'fixture-' + Date.now(),
    sop: `${sop.code} · REV ${sop.rev}`,
    at: new Date().toISOString(),
    stages: ['SELECTED', 'APPROVED', 'INTERLOCKS', 'PREPARED', 'ACK', 'READBACK']
  });
  store.set('controlRuns', runs.slice(-10));
  closeModal();
  if (state.view === 'control') renderScreen();
  toast(`${sop.code} · SIMULATED VERIFIED — no endpoint, credential, PLC, or actuator was contacted.`, 'ok');
}

function runConnTest() {
  const sel = CONNECTORS.find(c => c.id === state.conn) || CONNECTORS[0];
  if (sel.status === 'AVAILABLE' || state.connTesting) return;
  state.connTesting = sel.id;
  if (state.view === 'connectors') renderScreen();
  setTimeout(() => {
    const ok = sel.status === 'SIMULATED';
    const msg = ok
      ? `SIMULATED OK — embedded fixture represents ${sel.points}; no endpoint or authentication was contacted`
      : `SIMULATED WARNING — embedded fixture represents stale data (${sel.fresh}); no endpoint was contacted`;
    const tests = store.get('connTests', {});
    tests[sel.id] = { ok, msg, at: new Date().toISOString() };
    store.set('connTests', tests);
    state.connTesting = null;
    if (state.view === 'connectors') renderScreen();
    toast(`${sel.name} · ${ok ? 'FIXTURE CHECK OK' : 'FIXTURE CHECK WARNING'} — ${msg}`, ok ? 'ok' : 'warn');
  }, 600);
}

function openMappingModal() {
  const sel = CONNECTORS.find(c => c.id === state.conn) || CONNECTORS[0];
  const seg = sel.kind.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const rows = [
    [`${sel.name.split(' ')[0].toLowerCase()}://raw/AI4402.PV`, `nordhaven/${seg}/boiler-b1/steam-flow`],
    [`${sel.name.split(' ')[0].toLowerCase()}://raw/TI1210.PV`, `nordhaven/${seg}/header/temperature`],
    [`${sel.name.split(' ')[0].toLowerCase()}://raw/FI0038.PV`, `nordhaven/${seg}/fuel-gas/flow`],
    [`${sel.name.split(' ')[0].toLowerCase()}://raw/PI7751.PV`, `nordhaven/${seg}/compressed-air/header-pressure`],
    [`${sel.name.split(' ')[0].toLowerCase()}://raw/EI2205.PV`, `nordhaven/${seg}/chiller-ch1/power`]
  ];
  const modal = $('#modal');
  modal.innerHTML = `
    <div class="head">
      <span class="t">ASSET MODEL MAPPING — ${esc(sel.name.toUpperCase())}</span>
      <button class="btn" data-action="modal-close" data-test="modal-close">CLOSE</button>
    </div>
    <div class="map-row" style="border-bottom:1px solid var(--line2);">
      <span class="src" style="color:var(--dim);letter-spacing:0.08em;font-size:9px;">VENDOR PATH</span>
      <span class="arr"></span>
      <span class="dst" style="color:var(--dim);letter-spacing:0.08em;font-size:9px;">CANONICAL ASSET PATH</span>
    </div>
    ${rows.map(([a, b]) => `<div class="map-row"><span class="src">${esc(a)}</span><span class="arr">→</span><span class="dst">${esc(b)}</span></div>`).join('')}
    <div class="foot-note">SAMPLE OF ${sel.total ? fmtInt(sel.total) : '—'} MAPPINGS · MAPPING IS READ-ONLY IN THIS PROTOTYPE — CANONICAL NAMES ARE OWNED BY THE ASSET MODEL.</div>`;
  $('#modal-overlay').classList.add('open');
}

function closeModal() { $('#modal-overlay').classList.remove('open'); }

/* ================================================================ NAV / TOPBAR / ROUTER */

function renderNav() {
  $('#nav').innerHTML = NAV.map(n =>
    `<button class="nav-item${state.view === n.id ? ' active' : ''}" data-nav="${n.id}" data-test="nav-${n.id}">
      <span class="num">${n.num}</span><span class="lbl">${n.label}</span>
    </button>`).join('');
}

function renderTopbar() {
  const P = calc.econ();
  $('#econ-chip').textContent = `ECONOMICS · GAS $${P.gas} · ELEC $${P.elec} · ${P.hours} h`;
}

const RENDERERS = {
  balance: renderBalance,
  hotspots: renderHotspots,
  opportunities: renderOpportunities,
  tracking: renderTracking,
  simulate: renderSimulate,
  benchmark: renderBenchmark,
  report: renderReport,
  connectors: renderConnectors,
  control: renderControl
};

function renderScreen() {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('visible', s.dataset.screen === state.view));
  RENDERERS[state.view]($(`#screen-${state.view}`));
}

function renderAll() {
  renderNav();
  renderTopbar();
  renderScreen();
  const n = NAV.find(x => x.id === state.view);
  document.title = `${n.num} · ${n.title} — Transient Energy`;
}

function parseRoute(hash) {
  const raw = String(hash || '').replace(/^#\/?/, '').toLowerCase().trim();
  const v = ROUTE_ALIASES[raw] || raw;
  return NAV.some(n => n.id === v) ? v : null;
}

function applyRoute() {
  const v = parseRoute(location.hash);
  if (!v) {
    state.view = 'balance';
    if (location.hash && location.hash !== '#/balance') {
      history.replaceState(null, '', '#/balance');
    }
  } else {
    state.view = v;
  }
  renderAll();
}

function go(view, opts) {
  opts = opts || {};
  if (opts.hs) state.hs = opts.hs;
  if (opts.opp) state.opp = opts.opp;
  if (opts.conn) state.conn = opts.conn;
  if (opts.sop) state.sop = opts.sop;
  if (state.view === view) { renderAll(); return; }
  location.hash = '#/' + view; // hashchange → applyRoute → renderAll
}

/* ================================================================ ECONOMICS POPOVER */

function openEconPopover() {
  const P = calc.econ();
  $('#econ-gas').value = P.gas;
  $('#econ-elec').value = P.elec;
  $('#econ-hours').value = P.hours;
  $('#econ-popover').classList.add('open');
}
function closeEconPopover() { $('#econ-popover').classList.remove('open'); }

function applyEcon() {
  const cur = calc.econ();
  const read = (id, k) => {
    const v = Number($(id).value);
    return isFinite(v) && $(id).value !== '' ? clamp(v, ECON_BOUNDS[k][0], ECON_BOUNDS[k][1]) : cur[k];
  };
  const next = { gas: read('#econ-gas', 'gas'), elec: read('#econ-elec', 'elec'), hours: Math.round(read('#econ-hours', 'hours')) };
  store.set('econ', next);
  closeEconPopover();
  renderAll();
  toast(`ECONOMICS UPDATED — gas $${next.gas} · elec $${next.elec} · ${next.hours} h/yr. All derived figures recomputed.`, 'ok');
}

function resetEcon() {
  store.set('econ', Object.assign({}, DEFAULT_ECON));
  openEconPopover(); // refresh fields
  renderAll();
  toast('ECONOMICS RESET to contract defaults.', 'ok');
}

/* ================================================================ EVENTS */

document.addEventListener('click', e => {
  const t = e.target;

  const navBtn = t.closest('[data-nav]');
  if (navBtn) { go(navBtn.dataset.nav); return; }

  const goBtn = t.closest('[data-go]');
  if (goBtn) { go(goBtn.dataset.go); return; }

  const lossNode = t.closest('[data-hs]');
  if (lossNode) { go('hotspots', { hs: lossNode.dataset.hs }); return; }

  const hsSel = t.closest('[data-hs-sel]');
  if (hsSel) { state.hs = hsSel.dataset.hsSel; renderScreen(); return; }

  const oppSel = t.closest('[data-opp-sel]');
  if (oppSel) { state.opp = oppSel.dataset.oppSel; renderScreen(); return; }

  const connSel = t.closest('[data-conn-sel]');
  if (connSel) { state.conn = connSel.dataset.connSel; renderScreen(); return; }

  const sopSel = t.closest('[data-sop-sel]');
  if (sopSel) { state.sop = sopSel.dataset.sopSel; renderScreen(); return; }

  const action = t.closest('[data-action]');
  if (action) {
    switch (action.dataset.action) {
      case 'sim-reset':
        state.sim = Object.assign({}, SIM_BASE);
        renderScreen();
        return;
      case 'sim-create':
        createRecommendation();
        return;
      case 'send-review':
        sendToReview();
        return;
      case 'export-pdf':
        exportPdf();
        return;
      case 'conn-test':
        if (!action.disabled) runConnTest();
        return;
      case 'conn-map':
        openMappingModal();
        return;
      case 'control-review':
        openControlModal();
        return;
      case 'control-execute':
        runControlFixture();
        return;
      case 'modal-close':
        closeModal();
        return;
    }
  }

  if (t.id === 'econ-chip') {
    const pop = $('#econ-popover');
    if (pop.classList.contains('open')) closeEconPopover(); else openEconPopover();
    return;
  }
  if (t.id === 'econ-apply') { applyEcon(); return; }
  if (t.id === 'econ-reset') { resetEcon(); return; }

  if (t.id === 'modal-overlay') { closeModal(); return; }

  // outside click closes popover
  if (!t.closest('#econ-popover') && $('#econ-popover').classList.contains('open')) closeEconPopover();
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('input[data-lever]')) {
    state.sim[t.dataset.lever] = Number(t.value);
    updateSimDynamic();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeEconPopover(); closeModal(); }
});

window.addEventListener('hashchange', applyRoute);

/* ================================================================ INIT */

window.EMS = { VERSION, data: DATA, store, calc, state, go, renderAll, renderScreen };

applyRoute();
if (!location.hash) history.replaceState(null, '', '#/balance');
window.__EMS_READY__ = true;
