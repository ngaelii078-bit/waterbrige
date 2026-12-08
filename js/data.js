/* Bridgewater Logistics CRM demo: sample data.
   Every person, customer, deal and figure in this file is fictional demo data. */
(function () {
  'use strict';
  const BW = (window.BW = window.BW || {});

  /* ---------- seeded random so the demo looks the same on every load ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let rnd = mulberry32(2518);
  const rint = (a, b) => Math.floor(rnd() * (b - a + 1)) + a;
  const rf = (a, b) => a + rnd() * (b - a);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const chance = (p) => rnd() < p;
  const roundTo = (v, s) => Math.round(v / s) * s;
  const weighted = (pairs) => { const t = pairs.reduce((s, p) => s + p[1], 0); let r = rnd() * t; for (const p of pairs) { if ((r -= p[1]) < 0) return p[0]; } return pairs[0][0]; };

  /* ---------- dates (all stored as ms timestamps) ---------- */
  const NOW = Date.now();
  const T0 = new Date(); T0.setHours(0, 0, 0, 0);
  const TODAY = T0.getTime();
  const DAY = 864e5;
  const at = (dayOffset, h = 9, m = 0) => { const d = new Date(TODAY + dayOffset * DAY); d.setHours(h, m, 0, 0); return d.getTime(); };
  const isWeekend = (ts) => { const g = new Date(ts).getDay(); return g === 0 || g === 6; };
  const monthStart = (off) => { const d = new Date(T0); d.setDate(1); d.setMonth(d.getMonth() + off); return d.getTime(); };
  const daysInMonth = (ts) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
  const DOM = new Date(TODAY).getDate();
  const DIM = daysInMonth(TODAY);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ---------- services (from bridgewaterlogistics.co.za) ---------- */
  const SERVICES = [
    { id: 'wh', name: 'Warehousing', short: 'Warehousing', icon: 'warehouse', c: 's1', range: [180000, 2400000], rev: [80000, 520000],
      blurb: 'TAPA FSR Level A secure storage in Kempton Park and Cape Town. Bulk and racked storage, high-value cages, pick and pack, kitting and sequencing.' },
    { id: 'dist', name: 'Distribution', short: 'Distribution', icon: 'package', c: 's2', range: [60000, 900000], rev: [40000, 380000],
      blurb: 'FTL, LTL, consolidated, courier, same-day, next-day, economy road and air freight to every major city.' },
    { id: 'ddl', name: 'Direct Dedicated Load', short: 'Dedicated Load', icon: 'truck', c: 's3', range: [40000, 650000], rev: [50000, 300000],
      blurb: 'Full truck loads of 10+ pallets, door to door across South Africa and neighbouring countries. One truck, no transfers.' },
    { id: 'cont', name: 'Containerised Transport', short: 'Containers', icon: 'container', c: 's4', range: [50000, 800000], rev: [40000, 260000],
      blurb: 'Steelbro SB362 sidelifters, rollbacks, low beds and links for port, depot and on-site container moves.' },
    { id: 'xd', name: 'Cross Docking', short: 'Cross Docking', icon: 'arrow-left-right', c: 's5', range: [80000, 900000], rev: [50000, 240000],
      blurb: 'Inbound to outbound in under 24 hours. Sort, consolidate and dispatch with live shipment status.' },
    { id: 'lh', name: 'Line Haul', short: 'Line Haul', icon: 'route', c: 's6', range: [120000, 2200000], rev: [120000, 700000],
      blurb: '1 to 36 ton superlink tautliners on every national route, plus SADC cross-border loads with vetted partners.' },
    { id: 'cpm', name: 'Consulting & Project Management', short: 'Consulting', icon: 'clipboard-list', c: 's7', range: [60000, 700000], rev: [30000, 160000],
      blurb: 'Warehouse set-ups and relocations, in-house logistics management and project cargo with labour and handling.' },
  ];
  const SVC = Object.fromEntries(SERVICES.map((s) => [s.id, s]));

  /* ---------- people (fictional) ---------- */
  const REPS = [
    { id: 'np', name: 'Nadia Pillay', svc: 'wh', quota: 1600000, phone: '082 614 2290' },
    { id: 'rs', name: 'Ruan Steyn', svc: 'wh', quota: 1200000, phone: '083 455 1872' },
    { id: 'lm', name: 'Lerato Mahlangu', svc: 'dist', quota: 800000, phone: '072 318 6641' },
    { id: 'ca', name: 'Craig Adams', svc: 'dist', quota: 650000, phone: '084 901 2257' },
    { id: 'bz', name: 'Bongani Zulu', svc: 'ddl', quota: 700000, phone: '076 220 4418' },
    { id: 'mf', name: 'Michelle Fourie', svc: 'ddl', quota: 550000, phone: '082 773 0915' },
    { id: 'ad', name: 'Ayesha Davids', svc: 'cont', quota: 750000, phone: '061 482 3306' },
    { id: 'ts', name: 'Tumelo Sithole', svc: 'cont', quota: 600000, phone: '073 664 9021' },
    { id: 'km', name: 'Kagiso Molefe', svc: 'xd', quota: 800000, phone: '079 135 7742' },
    { id: 'mj', name: 'Marius Jacobs', svc: 'lh', quota: 1800000, phone: '083 208 5519' },
    { id: 'pd', name: 'Precious Dube', svc: 'lh', quota: 1400000, phone: '071 590 2264' },
    { id: 'fe', name: 'Fatima Ebrahim', svc: 'cpm', quota: 550000, phone: '082 447 6093' },
  ];
  const REP = Object.fromEntries(REPS.map((r) => [r.id, r]));
  const repsFor = (svc) => REPS.filter((r) => r.svc === svc);

  const PERSONAS = [
    { id: 'mgmt', name: 'Andile Khumalo', role: 'Operations Director', home: '#/overview' },
    { id: 'sales', name: 'Nadia Pillay', role: 'Sales, Warehousing', home: '#/sales/wh/np' },
    { id: 'mkt', name: 'Jessica Naidoo', role: 'Marketing Manager', home: '#/marketing' },
    { id: 'fleet', name: 'Wayne Petersen', role: 'Fleet Controller', home: '#/fleet' },
  ];

  const FIRST = ['Thabo', 'Naledi', 'Sibusiso', 'Zanele', 'Pieter', 'Anele', 'Johan', 'Lindiwe', 'Ryan', 'Palesa', 'Mohammed', 'Karabo', 'Chantal', 'Siyabonga', 'Megan', 'Kgomotso', 'Riaan', 'Nomvula', 'Dylan', 'Refilwe', 'Yusuf', 'Busisiwe', 'Heinrich', 'Ntombi', 'Jason', 'Lebo', 'Priya', 'Mpho', 'Wikus', 'Tasneem'];
  const LAST = ['Mokoena', 'Dlamini', 'van der Merwe', 'Naidoo', 'Nkosi', 'Pretorius', 'Khumalo', 'Govender', 'Ndlovu', 'Joubert', 'Mabena', 'Peters', 'Sithebe', 'Coetzee', 'Moodley', 'Radebe', 'Engelbrecht', 'Maluleke', 'Abrahams', 'Mthembu', 'Hendricks', 'Zwane', 'Kotze', 'Moloi', 'Cassim', 'Nel', 'Baloyi', 'Fisher', 'Mahlaba', 'Olivier'];
  const ROLES = ['Logistics Manager', 'Supply Chain Director', 'Procurement Lead', 'Warehouse Supervisor', 'Finance Manager', 'Operations Director', 'Owner', 'Import Coordinator'];
  const mobile = () => `0${pick(['82', '83', '84', '72', '73', '76', '79', '61', '71'])} ${rint(100, 999)} ${rint(1000, 9999)}`;
  const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '').slice(0, 18);

  /* ---------- customers (fictional companies) ---------- */
  // [name, industry, city, primary service, status A=active P=prospect R=at risk]
  const CUST_SEED = [
    ['Highveld Agri Supplies', 'Agriculture', 'Bethal', 'lh', 'A'],
    ['Karoo Steel Fabricators', 'Manufacturing', 'Germiston', 'ddl', 'A'],
    ['Ubuntu Pharma Distributors', 'Pharmaceutical', 'Midrand', 'wh', 'A'],
    ['Cape Coastal Wines', 'Beverages', 'Stellenbosch', 'cont', 'A'],
    ['Mzansi Electronics Wholesale', 'Electronics', 'Isando', 'wh', 'A'],
    ['Protea Home & Living', 'Retail', 'Sandton', 'dist', 'A'],
    ['Limpopo Citrus Packers', 'Agriculture', 'Tzaneen', 'cont', 'P'],
    ['Vaal Industrial Chemicals', 'Chemicals', 'Vanderbijlpark', 'ddl', 'R'],
    ['Rand Auto Spares', 'Automotive', 'Kempton Park', 'xd', 'A'],
    ['Table Bay Seafoods', 'Cold chain', 'Cape Town', 'dist', 'A'],
    ['Kalahari Mining Equipment', 'Mining', 'Kathu', 'lh', 'A'],
    ['Indaba Furniture Co.', 'Retail', 'Durban', 'ddl', 'A'],
    ['Sunbelt Solar Distributors', 'Electronics', 'Centurion', 'wh', 'P'],
    ['Drakensberg Dairy', 'Cold chain', 'Estcourt', 'dist', 'A'],
    ['Isando Packaging Solutions', 'Manufacturing', 'Isando', 'xd', 'A'],
    ['Fynbos Botanicals', 'FMCG', 'Paarl', 'xd', 'P'],
    ['Bushveld Beverages', 'Beverages', 'Polokwane', 'lh', 'A'],
    ['Tshwane Office Interiors', 'Retail', 'Pretoria', 'cpm', 'P'],
    ['Golden Mile Online', 'E-commerce', 'Durban', 'wh', 'A'],
    ['AfriMed Devices', 'Pharmaceutical', 'Bryanston', 'dist', 'A'],
    ['Lekker Snacks Manufacturing', 'FMCG', 'Boksburg', 'dist', 'R'],
    ['Eastern Cape Timber', 'Construction', 'Gqeberha', 'lh', 'A'],
    ['Zambezi Trading', 'Retail', 'Harare', 'lh', 'A'],
    ['Gaborone Hardware Holdings', 'Construction', 'Gaborone', 'lh', 'A'],
    ['Maputo Bay Imports', 'FMCG', 'Maputo', 'ddl', 'A'],
    ['Namib Building Supplies', 'Construction', 'Windhoek', 'lh', 'A'],
    ['Jacaranda Cosmetics', 'FMCG', 'Pretoria', 'wh', 'A'],
    ['Springbok Tyre Distributors', 'Automotive', 'Alberton', 'xd', 'A'],
    ['Mother City Events', 'Events', 'Cape Town', 'cont', 'P'],
    ['Umhlanga Fashion House', 'Retail', 'Umhlanga', 'dist', 'A'],
    ['Kempton Steel Merchants', 'Manufacturing', 'Kempton Park', 'cont', 'A'],
    ['SwiftCart Marketplace', 'E-commerce', 'Johannesburg', 'dist', 'A'],
    ['Benoni Plastics', 'Manufacturing', 'Benoni', 'ddl', 'P'],
    ['West Coast Agri Co-op', 'Agriculture', 'Malmesbury', 'lh', 'A'],
    ['Magaliesberg Mining Supplies', 'Mining', 'Rustenburg', 'cpm', 'P'],
    ['Garden Route Organics', 'FMCG', 'George', 'dist', 'A'],
    ['Soweto Brewing Collective', 'Beverages', 'Soweto', 'xd', 'A'],
    ['Pinnacle Medical Wholesale', 'Pharmaceutical', 'Randburg', 'wh', 'A'],
    ['Platinum Belt Engineering', 'Mining', 'Brits', 'cpm', 'P'],
    ['Coastline Appliances', 'Electronics', 'Cape Town', 'xd', 'P'],
    ['Midrand Data Hardware', 'Electronics', 'Midrand', 'wh', 'P'],
    ['Richards Bay Bulk Minerals', 'Mining', 'Richards Bay', 'ddl', 'A'],
    ['Free State Grain Traders', 'Agriculture', 'Bloemfontein', 'lh', 'A'],
    ['Atlantic Cold Stores', 'Cold chain', 'Epping', 'cont', 'R'],
    ['Lowveld Nut Growers', 'Agriculture', 'Mbombela', 'lh', 'A'],
    ['Kasi Fresh Foods', 'FMCG', 'Tembisa', 'dist', 'A'],
    ['Eagle Power Tools', 'Retail', 'Germiston', 'wh', 'P'],
  ];
  const WC = ['Cape Town', 'Stellenbosch', 'Paarl', 'Malmesbury', 'Epping', 'George', 'Windhoek'];
  const CPM_CLIENTS = ['Isando Packaging Solutions', 'Jacaranda Cosmetics', 'Kalahari Mining Equipment', 'Protea Home & Living', 'Lekker Snacks Manufacturing'];
  const SEASON = [0.88, 0.94, 1.0, 0.96, 1.0, 0.98, 1.0, 1.02, 1.03, 1.06, 1.12, 1.08];
  const PEAKY = { dist: 1.6, xd: 1.5, wh: 1.25 };

  // the 12 complete months before this one, oldest first
  const MONTHS = Array.from({ length: 12 }, (_, i) => monthStart(i - 12));
  const MONTH_LABELS = MONTHS.map((m) => MON[new Date(m).getMonth()]);
  const THIS_MONTH = MON[new Date(TODAY).getMonth()];

  const customers = CUST_SEED.map((row, i) => {
    const [name, industry, city, primary, st] = row;
    const id = 'C' + String(101 + i);
    const status = st === 'P' ? 'Prospect' : st === 'R' ? 'At risk' : 'Active';
    const svcs = [primary];
    if (status !== 'Prospect') {
      const extra = rint(0, 2);
      for (let k = 0; k < extra; k++) { const s = pick(SERVICES).id; if (!svcs.includes(s) && s !== 'cpm') svcs.push(s); }
      if (CPM_CLIENTS.includes(name)) svcs.push('cpm'); // the live consulting projects listed in OPS.cpm
    }
    const owner = pick(repsFor(primary)).id;
    const domain = slug(name) + '.co.za';
    const contacts = Array.from({ length: rint(1, 3) }, (_, k) => {
      const f = pick(FIRST), l = pick(LAST);
      return { name: `${f} ${l}`, role: k === 0 ? pick(ROLES.slice(0, 3)) : pick(ROLES), phone: mobile(), email: `${f.toLowerCase()}@${domain}` };
    });
    // revenue per service per month
    const rev = {};
    let mtd = 0;
    if (status !== 'Prospect') {
      svcs.forEach((s) => {
        const [a, b] = SVC[s].rev;
        const base = roundTo(rf(a, b) * (s === primary ? 1 : 0.55), 1000);
        const g = status === 'At risk' ? -0.035 : rf(-0.004, 0.024);
        const amp = PEAKY[s] || 1;
        rev[s] = MONTHS.map((m, idx) => {
          const sea = 1 + (SEASON[new Date(m).getMonth()] - 1) * amp;
          const v = base * Math.pow(1 + g, idx - 11) * sea * rf(0.93, 1.07);
          return roundTo(v, 100);
        });
        const cur = rev[s][11] * (1 + g) * (1 + (SEASON[new Date(TODAY).getMonth()] - 1) * amp);
        mtd += roundTo(cur * (DOM / DIM) * rf(0.9, 1.1), 100);
      });
    }
    const monthly = MONTHS.map((_, idx) => Object.values(rev).reduce((s, arr) => s + arr[idx], 0));
    const thisYear = new Date(TODAY).getFullYear();
    const ytd = monthly.reduce((s, v, idx) => s + (new Date(MONTHS[idx]).getFullYear() === thisYear ? v : 0), 0) + mtd;
    const overdue = status !== 'Prospect' && chance(status === 'At risk' ? 0.9 : 0.16);
    const lastMonth = monthly[11] || 0;
    return {
      id, name, industry, city, primary, svcs, status, owner, contacts, domain,
      branch: WC.includes(city) ? 'CPT' : 'JHB',
      since: status === 'Prospect' ? null : rint(2009, 2025),
      rev, monthly, mtd, ytd,
      terms: pick(['30 days', '30 days', '45 days', '60 days', 'COD']),
      creditLimit: status === 'Prospect' ? 0 : roundTo(lastMonth * rf(1.4, 2.2), 10000),
      outstanding: roundTo(lastMonth * rf(0.8, 1.25), 100),
      overdueAmt: overdue ? roundTo(lastMonth * rf(0.25, 0.8), 100) : 0,
      overdueDays: overdue ? rint(34, 78) : 0,
      lastLoad: status === 'Prospect' ? null : at(-rint(0, status === 'At risk' ? 40 : 9), rint(7, 16), pick([0, 15, 30, 45])),
      notes: '',
      tier: 'Standard',
    };
  });
  // key accounts = top 7 by revenue, growth = next 10
  [...customers].filter((c) => c.status !== 'Prospect').sort((a, b) => b.ytd - a.ytd)
    .forEach((c, i) => { c.tier = i < 7 ? 'Key account' : i < 17 ? 'Growth' : 'Standard'; });
  const CUST = Object.fromEntries(customers.map((c) => [c.id, c]));
  const custByName = (n) => customers.find((c) => c.name === n);

  /* ---------- company revenue by service (sum of customers) ---------- */
  const revenue = {};
  SERVICES.forEach((s) => { revenue[s.id] = MONTHS.map((_, i) => customers.reduce((t, c) => t + (c.rev[s.id] ? c.rev[s.id][i] : 0), 0)); });
  const revTotal = MONTHS.map((_, i) => SERVICES.reduce((t, s) => t + revenue[s.id][i], 0));
  const revTarget = revTotal.map((v, i) => roundTo((revTotal.slice(Math.max(0, i - 2), i + 1).reduce((a, b) => a + b, 0) / Math.min(i + 1, 3)) * 1.035, 50000));
  const revMTD = customers.reduce((t, c) => t + c.mtd, 0);
  const monthTarget = roundTo(revTotal[11] * 1.06, 50000);
  const margin = MONTHS.map(() => +rf(19.2, 24.1).toFixed(1));

  /* ---------- deals ---------- */
  const STAGES = [
    { id: 'enquiry', name: 'Enquiry', prob: 0.1 },
    { id: 'qualified', name: 'Qualified', prob: 0.3 },
    { id: 'quoted', name: 'Quoted', prob: 0.5 },
    { id: 'negotiation', name: 'Negotiation', prob: 0.75 },
  ];
  const STAGE = Object.fromEntries(STAGES.map((s) => [s.id, s]));
  STAGE.won = { id: 'won', name: 'Won', prob: 1 };
  STAGE.lost = { id: 'lost', name: 'Lost', prob: 0 };

  const TITLES = {
    wh: [() => `${rint(8, 60) * 10} pallet positions, Kempton Park`, () => 'High-value cage storage (TAPA)', () => `Bulk storage, ${rint(6, 30) * 100} m²`, () => 'Pick and pack for online orders', () => 'Kitting and sequencing line', () => 'Seasonal overflow storage', () => 'Container unpack and store, Cape Town', () => 'Inventory management and reporting'],
    dist: [() => `Store replenishment, ${rint(12, 140)} stores`, () => 'Next-day courier, Gauteng', () => 'Consolidated drops to KZN', () => 'Same-day medical deliveries', () => 'Economy road freight, national', () => 'Air freight to Cape Town', () => 'Weekly LTL to Eastern Cape'],
    ddl: [() => 'Weekly FTL, Johannesburg to Durban', () => 'Dedicated 34t to Polokwane', () => `FTL to Gaborone, ${rint(4, 16)} loads a month`, () => 'High-risk load, Johannesburg to Cape Town', () => 'Dedicated reefer to Maputo', () => 'Daily FTL, Germiston to Pretoria'],
    cont: [() => 'Sidelifter moves, City Deep', () => `Container repositioning, ${rint(20, 90)} boxes a month`, () => 'Durban port to Kempton Park', () => 'Event site containers, Cape Town', () => 'Low bed abnormal load to Rustenburg', () => '40ft reefer shuttles, Epping'],
    xd: [() => 'Import cross-dock to retail DCs', () => `Sort and dispatch, ${rint(2, 12) * 100} pallets a week`, () => 'Inbound consolidation, Cape Town', () => 'E-commerce returns flow-through', () => 'Cross-dock onto SADC line haul'],
    lh: [() => 'JHB to CPT tautliner contract', () => 'JHB to DBN daily line haul', () => 'Cross-border to Harare via Beitbridge', () => 'Cape Town to Windhoek weekly', () => `National network, ${rint(20, 80)} loads a month`, () => 'JHB to Lusaka (broker division)', () => 'Short-term superlink hire'],
    cpm: [() => 'Warehouse relocation project', () => 'In-house logistics management', () => 'Project cargo, mine expansion', () => 'DC layout and WMS rollout', () => 'Fleet management takeover', () => 'Peak-season labour and handling'],
  };
  const NEXT = {
    enquiry: ['Call back to scope volumes', 'Send capability deck', 'Book a site visit', 'Confirm lanes and frequency'],
    qualified: ['Prepare quote', 'Rate check with ops', 'Site visit follow-up', 'Confirm pallet profile'],
    quoted: ['Follow up on quote', 'Walk through rates', 'Revise quote for volume', 'Answer SLA questions'],
    negotiation: ['Agree SLA terms', 'Send contract for signature', 'Final rate approval', 'Credit application'],
  };
  const SOURCES = ['Website enquiry', 'Google Ads', 'LinkedIn', 'Referral', 'Existing customer', 'Logistics expo', 'Cold call', 'Email campaign'];
  const LOST_WHY = ['Price', 'Went with incumbent', 'Project postponed', 'No capacity on lane', 'Chose in-house fleet'];

  const deals = [];
  let dseq = 1200;
  const active = customers.filter((c) => c.status !== 'Prospect');
  const prospects = customers.filter((c) => c.status === 'Prospect');
  const dealValue = (svc, f = 1) => roundTo(rf(SVC[svc].range[0], SVC[svc].range[1]) * f, 5000);

  REPS.forEach((rep) => {
    // open deals
    const n = rint(6, 9);
    for (let k = 0; k < n; k++) {
      const stage = weighted([['enquiry', 3], ['qualified', 2.6], ['quoted', 3], ['negotiation', 2]]);
      const own = prospects.filter((c) => c.primary === rep.svc);
      const cust = own.length && chance(0.45) ? pick(own) : chance(0.3) ? pick(prospects) : pick(active);
      const created = at(-rint(3, 70), rint(8, 16));
      deals.push({
        id: 'D-' + dseq++, title: pick(TITLES[rep.svc])(), cust: cust.id, svc: rep.svc, owner: rep.id, stage,
        value: dealValue(rep.svc, stage === 'enquiry' ? 0.8 : 1), created,
        close: at(rint(4, 75)), touched: Math.max(created, at(-rint(0, 12), rint(8, 16))),
        next: pick(NEXT[stage]), source: pick(SOURCES), urgent: chance(0.14),
      });
    }
    // won history: last 5 months + this month to date
    for (let m = -5; m <= 0; m++) {
      const target = m === 0 ? rep.quota * rf(0.28, 0.78) : rep.quota * rf(0.68, 1.28);
      const k = rint(1, 3);
      let left = target;
      for (let j = 0; j < k; j++) {
        const v = j === k - 1 ? left : left * rf(0.3, 0.6);
        left -= v;
        const ms = monthStart(m);
        const maxDay = m === 0 ? DOM : daysInMonth(ms);
        const close = ms + (rint(1, maxDay) - 1) * DAY + rint(9, 16) * 36e5;
        const cust = pick(active);
        deals.push({ id: 'D-' + dseq++, title: pick(TITLES[rep.svc])(), cust: cust.id, svc: rep.svc, owner: rep.id, stage: 'won', value: roundTo(Math.max(v, 20000), 5000), created: close - rint(15, 60) * DAY, close, touched: close, next: '', source: pick(SOURCES), urgent: false });
      }
    }
    // lost
    for (let j = 0, l = rint(1, 3); j < l; j++) {
      const close = at(-rint(4, 85), 11);
      deals.push({ id: 'D-' + dseq++, title: pick(TITLES[rep.svc])(), cust: pick(customers).id, svc: rep.svc, owner: rep.id, stage: 'lost', value: dealValue(rep.svc), created: close - rint(15, 50) * DAY, close, touched: close, next: '', source: pick(SOURCES), urgent: false, why: pick(LOST_WHY) });
    }
  });

  /* ---------- quotes ---------- */
  let qseq = 380;
  const quotes = [];
  deals.forEach((d) => {
    let status = null, sent = d.touched;
    if (d.stage === 'quoted') status = weighted([['Sent', 3], ['Viewed', 4], ['Expired', 0.6]]);
    else if (d.stage === 'negotiation') status = weighted([['Viewed', 2], ['Revised', 3]]);
    else if (d.stage === 'qualified' && chance(0.3)) status = 'Draft';
    else if (d.stage === 'won' && d.close > at(-60)) { status = 'Accepted'; sent = d.close - rint(5, 20) * DAY; }
    else if (d.stage === 'lost' && d.close > at(-60)) { status = 'Declined'; sent = d.close - rint(5, 20) * DAY; }
    if (!status) return;
    quotes.push({ no: 'Q-' + String(new Date(TODAY).getFullYear()).slice(2) + '-0' + qseq++, deal: d.id, cust: d.cust, svc: d.svc, owner: d.owner, amount: d.value, sent, valid: sent + 30 * DAY, status, views: status === 'Viewed' || status === 'Revised' ? rint(1, 6) : 0 });
  });

  /* ---------- activities (calls, visits, meetings) ---------- */
  const ATYPES = { call: 'phone', email: 'mail', meeting: 'users', visit: 'map-pin', whatsapp: 'message-circle' };
  const activities = [];
  let aseq = 1;
  REPS.forEach((rep) => {
    const mine = deals.filter((d) => d.owner === rep.id && STAGE[d.stage].prob > 0 && d.stage !== 'won');
    for (let off = -10; off <= 6; off++) {
      const day = at(off);
      if (isWeekend(day)) continue;
      const count = off === 0 ? rint(3, 5) : off > 0 ? rint(1, 3) : rint(0, 2);
      const hours = [8, 9, 10, 11, 13, 14, 15, 16].sort(() => rnd() - 0.5).slice(0, count).sort((a, b) => a - b);
      hours.forEach((h) => {
        const d = pick(mine);
        if (!d) return;
        const c = CUST[d.cust];
        const type = weighted([['call', 4], ['email', 2], ['meeting', 1.5], ['visit', 1.4], ['whatsapp', 1.2]]);
        const who = c.contacts[0].name.split(' ')[0];
        const subj = {
          call: `Call ${who} about ${d.title.toLowerCase()}`,
          email: pick([`Send revised rates to ${who}`, `Email SLA draft to ${who}`, `Send capability deck to ${who}`]),
          meeting: pick([`Rate review with ${c.name}`, `Teams call: volumes and lanes`, `Contract walk-through`]),
          visit: pick([`Site visit at ${c.city}`, `Warehouse tour for ${who}`, `Depot visit, ${c.city}`]),
          whatsapp: `WhatsApp ${who} with load update`,
        }[type];
        const when = at(off, h, pick([0, 0, 15, 30, 45]));
        activities.push({ id: 'A' + aseq++, rep: rep.id, type, deal: d.id, cust: c.id, when, dur: type === 'visit' ? 90 : type === 'meeting' ? 45 : 15, subject: subj, done: when < NOW && chance(0.92) });
      });
    }
  });

  /* ---------- campaigns & leads ---------- */
  const CHANNELS = ['Google Ads', 'Website', 'LinkedIn', 'Referral', 'Facebook', 'Email', 'Event', 'Cold outreach'];
  const campaigns = [
    { id: 'cp1', name: 'Secure storage, Kempton Park', channel: 'Google Ads', svc: 'wh', status: 'Live', budget: 45000, start: at(-62) },
    { id: 'cp2', name: 'TAPA Level A for high-value cargo', channel: 'LinkedIn', svc: 'wh', status: 'Live', budget: 38000, start: at(-48) },
    { id: 'cp3', name: 'SADC cross-border line haul', channel: 'LinkedIn', svc: 'lh', status: 'Live', budget: 52000, start: at(-70) },
    { id: 'cp4', name: 'Peak season store replenishment', channel: 'Email', svc: 'dist', status: 'Live', budget: 12000, start: at(-34) },
    { id: 'cp5', name: 'Sidelifter container moves', channel: 'Google Ads', svc: 'cont', status: 'Live', budget: 28000, start: at(-55) },
    { id: 'cp6', name: 'Cape Town cross-dock launch', channel: 'Email', svc: 'xd', status: 'Ended', budget: 9000, start: at(-88) },
    { id: 'cp7', name: 'SME courier and next-day', channel: 'Facebook', svc: 'dist', status: 'Live', budget: 22000, start: at(-40) },
    { id: 'cp8', name: 'Logistics expo, Midrand', channel: 'Event', svc: 'lh', status: 'Ended', budget: 65000, start: at(-76) },
    { id: 'cp9', name: 'Customer referral programme', channel: 'Referral', svc: 'ddl', status: 'Live', budget: 15000, start: at(-90) },
    { id: 'cp10', name: 'Warehouse relocation guide', channel: 'Website', svc: 'cpm', status: 'Draft', budget: 8000, start: at(5) },
  ];
  const PLACES = ['Alrode', 'Benoni', 'Centurion', 'Durban North', 'Germiston', 'Isando', 'Jet Park', 'Kya Sand', 'Lanseria', 'Montague Gardens', 'Pinetown', 'Spartan', 'Stikland', 'Wadeville', 'Westmead', 'Brackenfell', 'Riverhorse', 'Hammarsdale', 'Aeroton', 'Chloorkop', 'Linbro Park', 'Robertville'];
  const NOUNS = ['Foods', 'Steel', 'Imports', 'Medical', 'Textiles', 'Distributors', 'Hardware', 'Pharma', 'Paints', 'Plastics', 'Electrical', 'Furnishings', 'Beverages', 'Agri', 'Engineering', 'Packaging', 'Cosmetics', 'Auto Parts', 'Solar', 'Tiles'];
  const MSG = {
    wh: [(c) => `Looking for ${rint(5, 40) * 10} pallet positions in ${pick(['Johannesburg', 'Kempton Park', 'Cape Town'])} from ${pick(MON)}. Stock is high value, so security matters.`, () => 'Need storage plus pick and pack for about 300 online orders a day.', () => 'Do you have bonded-style or caged storage for electronics?'],
    dist: [() => `Can you deliver to ${rint(10, 60)} stores weekly across Gauteng and KZN?`, () => 'Need a next-day courier option for parcels to Cape Town and Durban.', () => 'Looking for same-day deliveries in Johannesburg for medical stock.'],
    ddl: [() => `We have ${rint(10, 30)} pallets a week from Germiston to Durban. Need a dedicated truck.`, () => 'Need a quote for a full load to Gaborone, twice a month.', () => 'High-risk load to Cape Town, needs tracking and a dedicated vehicle.'],
    cont: [() => `Need ${rint(4, 20)} containers moved from City Deep to our site each month.`, () => 'Do you have sidelifters for container drops at an event site?', () => 'Container repositioning inside our yard, about 10 boxes.'],
    xd: [() => 'Imports arrive weekly and need splitting to 6 DCs within 24h.', () => 'Looking for cross-docking in Cape Town for inbound consolidation.'],
    lh: [() => `Regular loads Johannesburg to ${pick(['Harare', 'Lusaka', 'Windhoek', 'Maputo'])}. Need cross-border rates.`, () => `About ${rint(10, 40)} loads a month JHB to CPT on tautliners.`, () => 'Need short-term superlink hire for 3 months.'],
    cpm: [() => 'We are moving warehouses in March and need a project manager plus labour.', () => 'Looking for someone to run our in-house logistics.'],
  };
  const chanSvcCampaign = (channel, svc) => campaigns.find((c) => c.channel === channel && c.svc === svc && c.status !== 'Draft');
  const leads = [];
  const usedNames = new Set();
  for (let i = 0; i < 176; i++) {
    const age = Math.floor(Math.pow(rnd(), 1.35) * 90); // more recent leads than old ones
    const channel = weighted([['Google Ads', 30], ['Website', 20], ['LinkedIn', 15], ['Referral', 10], ['Facebook', 8], ['Email', 8], ['Event', 5], ['Cold outreach', 4]]);
    let svc = weighted([['wh', 24], ['dist', 22], ['ddl', 14], ['cont', 11], ['xd', 9], ['lh', 16], ['cpm', 4]]);
    let camp = chanSvcCampaign(channel, svc);
    if (!camp && chance(0.88)) { const cs = campaigns.filter((c) => c.channel === channel && c.status !== 'Draft'); if (cs.length) { camp = pick(cs); svc = camp.svc; } }
    if (camp && at(-age) < camp.start) camp = null;
    let company;
    do { company = `${pick(PLACES)} ${pick(NOUNS)}`; } while (usedNames.has(company));
    usedNames.add(company);
    const f = pick(FIRST), l = pick(LAST);
    let status;
    if (age < 2) status = weighted([['New', 8], ['Contacted', 2]]);
    else if (age < 10) status = weighted([['New', 2], ['Contacted', 5], ['Qualified', 3], ['Disqualified', 1]]);
    else status = weighted([['Contacted', 2.5], ['Qualified', 2.2], ['Converted', 2.0], ['Disqualified', 2.0]]);
    const reps = repsFor(svc);
    leads.push({
      id: 'L' + (5000 + i), company, contact: `${f} ${l}`, phone: mobile(), email: `${f.toLowerCase()}@${slug(company)}.co.za`,
      channel, camp: camp ? camp.id : null, svc, msg: pick(MSG[svc])(), created: at(-age, rint(7, 18), rint(0, 59)),
      status, rep: status === 'New' && chance(0.6) ? null : pick(reps).id,
      est: dealValue(svc, rf(0.5, 1)), firstReply: rint(9, 260),
    });
  }
  leads.sort((a, b) => b.created - a.created);
  campaigns.forEach((c) => {
    const ls = leads.filter((l) => l.camp === c.id);
    const n = ls.length;
    const days = Math.max(1, Math.min(60, (TODAY - c.start) / DAY));
    c.spend = c.status === 'Draft' ? 0 : roundTo(Math.min(c.budget, c.budget * (c.status === 'Ended' ? 1 : days / 60) * rf(0.85, 1)), 100);
    c.clicks = c.status === 'Draft' ? 0 : n * rint(9, 22) + rint(20, 80);
    c.reach = c.clicks * rint(28, 66);
  });

  /* ---------- fleet: places, routes, drivers, vehicles, trips ---------- */
  const PL = {
    kp: [-26.1006, 28.231, 'Kempton Park depot'], cpt: [-33.969, 18.597, 'Airport City depot'], jhb: [-26.2041, 28.0473, 'Johannesburg'],
    pta: [-25.7479, 28.2293, 'Pretoria'], mid: [-25.9992, 28.1263, 'Midrand'], heid: [-26.5047, 28.3573, 'Heidelberg'],
    hsm: [-28.2723, 29.1294, 'Harrismith'], est: [-29.0081, 29.8711, 'Estcourt'], pmb: [-29.6006, 30.3794, 'Pietermaritzburg'],
    dbn: [-29.8587, 31.0218, 'Durban'], dbnport: [-29.871, 31.026, 'Durban port'], kroon: [-27.6504, 27.2349, 'Kroonstad'],
    bfn: [-29.0852, 26.1596, 'Bloemfontein'], col: [-30.7222, 25.0976, 'Colesberg'], bw: [-32.3567, 22.583, 'Beaufort West'],
    lain: [-33.196, 20.854, 'Laingsburg'], wor: [-33.6461, 19.4485, 'Worcester'], swel: [-34.0226, 20.4417, 'Swellendam'],
    geo: [-33.963, 22.4617, 'George'], pe: [-33.9608, 25.6022, 'Gqeberha'], bela: [-24.885, 28.294, 'Bela-Bela'],
    plk: [-23.9045, 29.4689, 'Polokwane'], mus: [-22.35, 30.04, 'Musina'], bb: [-22.217, 29.989, 'Beitbridge border'],
    masv: [-20.0744, 30.8328, 'Masvingo'], hre: [-17.8252, 31.0335, 'Harare'], emal: [-25.8713, 29.2332, 'eMalahleni'],
    mbo: [-25.4753, 30.9694, 'Mbombela'], komati: [-25.433, 31.955, 'Lebombo border'], mpm: [-25.9692, 32.5732, 'Maputo'],
    rus: [-25.6676, 27.2421, 'Rustenburg'], zee: [-25.5405, 26.0753, 'Zeerust'], skil: [-25.27, 25.68, 'Skilpadshek border'],
    gab: [-24.6282, 25.9231, 'Gaborone'], clan: [-32.1786, 18.8913, 'Clanwilliam'], spr: [-29.6643, 17.8865, 'Springbok'],
    vio: [-28.762, 17.628, 'Vioolsdrif border'], ktm: [-26.5833, 18.1333, 'Keetmanshoop'], mar: [-24.6333, 17.9667, 'Mariental'],
    whk: [-22.5609, 17.0658, 'Windhoek'], erm: [-26.5333, 29.9833, 'Ermelo'], vry: [-27.7695, 30.7916, 'Vryheid'],
    emp: [-28.75, 31.89, 'Empangeni'], rb: [-28.7807, 32.0383, 'Richards Bay'], klerk: [-26.8521, 26.6667, 'Klerksdorp'],
    kim: [-28.7282, 24.7499, 'Kimberley'], citydeep: [-26.2244, 28.0806, 'City Deep terminal'], isando: [-26.142, 28.205, 'Isando'],
    sandton: [-26.1076, 28.0567, 'Sandton'], rand: [-26.0936, 28.0064, 'Randburg'], soweto: [-26.2485, 27.854, 'Soweto'],
    tembisa: [-25.9964, 28.2268, 'Tembisa'], cent: [-25.86, 28.189, 'Centurion'], epping: [-33.93, 18.54, 'Epping'],
    ctcbd: [-33.9249, 18.4241, 'Cape Town CBD'], tzan: [-23.8332, 30.1635, 'Tzaneen'],
  };
  const ROUTES = {
    'jhb-dbn': { road: 'N3', pts: ['kp', 'heid', 'hsm', 'est', 'pmb', 'dbn'] },
    'dbn-kp': { road: 'N3', pts: ['dbnport', 'pmb', 'est', 'hsm', 'heid', 'kp'] },
    'jhb-cpt': { road: 'N1', pts: ['kp', 'jhb', 'kroon', 'bfn', 'col', 'bw', 'lain', 'wor', 'cpt'] },
    'cpt-pe': { road: 'N2', pts: ['cpt', 'swel', 'geo', 'pe'] },
    'jhb-plk': { road: 'N1 North', pts: ['kp', 'pta', 'bela', 'plk'] },
    'jhb-hre': { road: 'N1 via Beitbridge', pts: ['kp', 'pta', 'bela', 'plk', 'mus', 'bb', 'masv', 'hre'], border: 'bb' },
    'jhb-mpm': { road: 'N4 via Lebombo', pts: ['kp', 'emal', 'mbo', 'komati', 'mpm'], border: 'komati' },
    'jhb-mbo': { road: 'N4', pts: ['kp', 'emal', 'mbo'] },
    'jhb-gab': { road: 'N4 via Skilpadshek', pts: ['kp', 'rus', 'zee', 'skil', 'gab'], border: 'skil' },
    'cpt-whk': { road: 'N7 / B1', pts: ['cpt', 'clan', 'spr', 'vio', 'ktm', 'mar', 'whk'], border: 'vio' },
    'jhb-rb': { road: 'N17 / N2', pts: ['kp', 'erm', 'vry', 'emp', 'rb'] },
    'jhb-kim': { road: 'N12', pts: ['kp', 'klerk', 'kim'] },
    'jhb-local': { road: 'Gauteng drops', pts: ['kp', 'isando', 'sandton', 'rand', 'soweto'] },
    'kp-mid': { road: 'R21 / N1', pts: ['kp', 'tembisa', 'mid', 'cent'] },
    'citydeep-kp': { road: 'City Deep shuttle', pts: ['citydeep', 'isando', 'kp'] },
    'cpt-local': { road: 'Cape metro', pts: ['cpt', 'epping', 'ctcbd'] },
    'tzan-kp': { road: 'R71 / N1', pts: ['tzan', 'plk', 'bela', 'pta', 'kp'] },
  };
  const hav = (a, b) => { const R = 6371, t = Math.PI / 180; const dLa = (b[0] - a[0]) * t, dLo = (b[1] - a[1]) * t; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  Object.entries(ROUTES).forEach(([k, r]) => {
    r.id = k; r.coords = r.pts.map((p) => [PL[p][0], PL[p][1]]);
    r.cum = [0]; for (let i = 1; i < r.coords.length; i++) r.cum.push(r.cum[i - 1] + hav(r.coords[i - 1], r.coords[i]) * 1.12);
    r.km = Math.round(r.cum[r.cum.length - 1]);
    r.from = PL[r.pts[0]][2]; r.to = PL[r.pts[r.pts.length - 1]][2];
  });

  const DRIVER_NAMES = ['Sipho Mthembu', 'Johannes Kruger', 'Themba Nkosi', 'Pieter du Plessis', 'Mandla Dlamini', 'Elias Maseko', 'Gerrit Venter', 'Lucky Mabaso', 'Vusi Shabalala', 'Andries Smit', 'Bheki Ngcobo', 'Tshepo Modise', 'Jabu Khoza', 'Hendrik Visser', 'Sizwe Mhlongo', 'Kabelo Tau', 'Petrus Nel', 'Zakhele Cele', 'Moses Banda', 'Simon Chauke', 'Danie Erasmus', 'Lungelo Mkhize'];
  const drivers = DRIVER_NAMES.map((name, i) => ({
    id: 'DR' + String(i + 1).padStart(2, '0'), name, phone: mobile(),
    licence: i < 17 ? 'EC (Code 14)' : 'C1 (Code 10)',
    prdp: at(i === 4 ? 12 : i === 13 ? 26 : rint(60, 640)),
    years: rint(1, 19), branch: i >= 18 ? 'CPT' : 'JHB',
    safety: i === 7 ? 71 : rint(78, 99), ontime: +rf(86, 99.6).toFixed(1),
    kmMTD: rint(900, 7800), tripsMTD: rint(3, 22), harsh: rint(0, 6), speeding: rint(0, 4),
  }));
  const regGP = () => `${pick('BCDFGHJKLMNPRSTVWXYZ')}${pick('BCDFGHJKLMNPRSTVWXYZ')} ${rint(10, 99)} ${pick('BCDFGHJKLMNPRSTVWXYZ')}${pick('BCDFGHJKLMNPRSTVWXYZ')} GP`;
  const regWC = () => `CA ${rint(100, 999)}-${rint(100, 999)}`;
  const VTYPES = {
    superlink: { label: 'Superlink tautliner, 34t', make: ['Volvo FH 440', 'Scania R460', 'Mercedes-Benz Actros 2645'] },
    sidelifter: { label: 'Sidelifter, Steelbro SB362', make: ['Volvo FH 520'] },
    rigid8: { label: 'Rigid 8t curtain side', make: ['Isuzu FTR 850', 'Hino 500'] },
    reefer: { label: 'Reefer 14t', make: ['Isuzu FVZ 1400'] },
    pantech: { label: 'Pantech 4t', make: ['Isuzu NPR 400'] },
    bakkie: { label: '1t bakkie', make: ['Toyota Hilux 2.4'] },
    lowbed: { label: 'Low bed (abnormal)', make: ['MAN TGS 27.440'] },
  };
  const vehicles = [];
  const mkV = (type, branch) => { const v = { reg: branch === 'CPT' ? regWC() : regGP(), type, label: VTYPES[type].label, make: pick(VTYPES[type].make), branch, odo: rint(80000, 690000) }; vehicles.push(v); return v; };

  // handcrafted live trips: [route, customer, service, cargo, vehicle type, status, progress]
  const TRIP_SEED = [
    ['jhb-dbn', 'Indaba Furniture Co.', 'ddl', '26 pallets, furniture', 'superlink', 'transit', 0.42],
    ['jhb-cpt', 'Protea Home & Living', 'lh', 'Mixed retail stock, 34t', 'superlink', 'transit', 0.63],
    ['jhb-cpt', 'Mzansi Electronics Wholesale', 'lh', 'High-value electronics, TAPA escort', 'superlink', 'delayed', 0.31],
    ['dbn-kp', 'Golden Mile Online', 'cont', '2 x 40ft containers', 'sidelifter', 'transit', 0.55],
    ['jhb-hre', 'Zambezi Trading', 'lh', 'Groceries and FMCG, 30t', 'superlink', 'border', null],
    ['jhb-mpm', 'Maputo Bay Imports', 'ddl', 'Building materials, 28t', 'superlink', 'transit', 0.72],
    ['jhb-gab', 'Gaborone Hardware Holdings', 'lh', 'Hardware, 28 pallets', 'superlink', 'transit', 0.48],
    ['cpt-whk', 'Namib Building Supplies', 'lh', 'Cement and roofing sheets', 'superlink', 'transit', 0.37],
    ['cpt-pe', 'Garden Route Organics', 'dist', 'Consolidated drops, 6 stops', 'rigid8', 'transit', 0.58],
    ['jhb-plk', 'Bushveld Beverages', 'dist', 'Beverages, 22 pallets', 'superlink', 'transit', 0.81],
    ['jhb-local', 'SwiftCart Marketplace', 'dist', 'Next-day parcels, 148 drops', 'pantech', 'transit', 0.35],
    ['citydeep-kp', 'Rand Auto Spares', 'cont', '40ft container repositioning', 'sidelifter', 'loading', 0],
    ['jhb-rb', 'Richards Bay Bulk Minerals', 'ddl', 'Mining consumables, 34t', 'superlink', 'transit', 0.22],
    ['jhb-kim', 'Kalahari Mining Equipment', 'lh', 'Drill rig spares, abnormal', 'lowbed', 'transit', 0.6],
    ['cpt-local', 'Table Bay Seafoods', 'dist', 'Frozen seafood at -18°C', 'reefer', 'offloading', 1],
    ['kp-mid', 'Ubuntu Pharma Distributors', 'dist', 'Pharma, same-day', 'bakkie', 'transit', 0.5],
    ['jhb-mbo', 'Lowveld Nut Growers', 'lh', 'Packaging back-load', 'superlink', 'delayed', 0.66],
    ['tzan-kp', 'Drakensberg Dairy', 'dist', 'Chilled dairy, 18 pallets', 'reefer', 'transit', 0.27],
  ];
  const DELAYS = { 'jhb-cpt': 'Stop-and-go at roadworks on the N1 near Kroonstad', 'jhb-mbo': 'Heavy traffic at the Machado toll plaza on the N4' };
  let wb = 48210, di = 0;
  const trips = TRIP_SEED.map((row, i) => {
    const [route, cname, svc, cargo, vtype, status, prog] = row;
    const r = ROUTES[route];
    const cpt = ['cpt-whk', 'cpt-pe', 'cpt-local'].includes(route);
    const driver = cpt ? drivers[18 + (i % 4)] : drivers[di++ % 18];
    const v = mkV(vtype, cpt ? 'CPT' : 'JHB');
    let progress = prog;
    if (status === 'border') progress = r.cum[r.pts.indexOf(r.border)] / r.cum[r.cum.length - 1];
    const local = r.km < 120;
    const avg = local ? 38 : vtype === 'lowbed' ? 55 : 74;
    const kmDone = r.km * progress;
    const departed = status === 'loading' ? null : NOW - (kmDone / avg) * 36e5 - rint(10, 50) * 6e4;
    const delayMin = status === 'delayed' ? rint(55, 150) : 0;
    const planned = (departed || NOW + 40 * 6e4) + (r.km / avg) * 36e5;
    const c = custByName(cname);
    const reefer = vtype === 'reefer';
    return {
      id: 'WB-' + wb++, route, cust: c.id, svc, cargo, driver: driver.id, vehicle: v.reg, vlabel: v.label, vmake: v.make,
      status, progress, departed, planned, delayMin, avg,
      speed: status === 'transit' ? rint(local ? 28 : 64, local ? 55 : 82) : status === 'delayed' ? rint(0, 22) : 0,
      fuel: rint(28, 86), driveMin: status === 'loading' ? 0 : Math.min(540, Math.round((kmDone / avg) * 60) % 600),
      pallets: /pallet/.test(cargo) ? +cargo.match(/(\d+) pallets/)[1] : rint(8, 30),
      weight: vtype === 'bakkie' ? 0.8 : vtype === 'pantech' ? 3.6 : vtype === 'rigid8' ? 7.4 : rint(18, 34),
      value: /TAPA|electronics|Pharma/.test(cargo) ? rint(4, 18) * 1e6 : rint(3, 30) * 1e5,
      temp: reefer ? (/Frozen/.test(cargo) ? -18.4 : 3.1) : null,
      delayWhy: status === 'delayed' ? DELAYS[route] || 'Tyre change at a truck stop' : '',
      borderWait: status === 'border' ? rint(95, 240) : 0,
    };
  });
  // vehicles parked at depots
  ['superlink', 'rigid8', 'sidelifter', 'pantech'].forEach((t, i) => mkV(t, i === 3 ? 'CPT' : 'JHB'));
  const depotIdle = vehicles.slice(-4).map((v, i) => ({ reg: v.reg, label: v.label, branch: v.branch, why: ['Service due, 14:00 booking', 'Available', 'Available', 'Driver on rest day'][i] }));

  const delivered = [
    { wb: 'WB-48188', cust: 'Pinnacle Medical Wholesale', place: 'Randburg', t: at(0, 7, 42), by: 'T. Mokoena', ontime: true },
    { wb: 'WB-48191', cust: 'Kasi Fresh Foods', place: 'Tembisa', t: at(0, 8, 15), by: 'N. Dlamini', ontime: true },
    { wb: 'WB-48194', cust: 'Springbok Tyre Distributors', place: 'Alberton', t: at(0, 8, 58), by: 'R. Joubert', ontime: true },
    { wb: 'WB-48196', cust: 'Cape Coastal Wines', place: 'Stellenbosch', t: at(0, 9, 30), by: 'C. Hendricks', ontime: false },
    { wb: 'WB-48199', cust: 'Soweto Brewing Collective', place: 'Soweto', t: at(0, 10, 5), by: 'K. Radebe', ontime: true },
    { wb: 'WB-48203', cust: 'Isando Packaging Solutions', place: 'Isando', t: at(0, 10, 47), by: 'P. Govender', ontime: true },
  ].filter((d) => d.t < NOW);

  const controlFeed = [];
  trips.forEach((t) => {
    const d = drivers.find((x) => x.id === t.driver);
    const r = ROUTES[t.route];
    if (t.status === 'delayed') controlFeed.push({ t: NOW - rint(5, 40) * 6e4, lvl: 'bad', icon: 'clock', text: `${t.id} running ${Math.round(t.delayMin / 60 * 10) / 10}h late on the ${r.road}. ${t.delayWhy}.`, trip: t.id });
    if (t.status === 'border') controlFeed.push({ t: NOW - rint(10, 30) * 6e4, lvl: 'warn', icon: 'flag', text: `${t.id} queued at ${PL[r.border][2]}, ${Math.floor(t.borderWait / 60)}h ${t.borderWait % 60}m so far. Clearing agent notified.`, trip: t.id });
    if (t.speed > 80) controlFeed.push({ t: NOW - rint(2, 25) * 6e4, lvl: 'warn', icon: 'gauge', text: `Over speed: ${d.name} at ${t.speed} km/h on the ${r.road} (limit 80 km/h for heavy vehicles).`, trip: t.id });
  });
  const drv = (t) => drivers.find((x) => x.id === t.driver).name;
  controlFeed.push(
    { t: NOW - 52 * 6e4, lvl: 'warn', icon: 'video', text: `Camera: fatigue alert for ${drv(trips[7])} on the N7. Control room called the driver and a rest stop is confirmed.`, trip: trips[7].id },
    { t: NOW - 75 * 6e4, lvl: 'info', icon: 'shield-check', text: `TAPA escort joined ${trips[2].id} at the Grasmere toll plaza.`, trip: trips[2].id },
    { t: NOW - 96 * 6e4, lvl: 'bad', icon: 'triangle-alert', text: `Harsh braking: ${drv(trips[8])} on the N2 near Swellendam. No damage reported.`, trip: trips[8].id },
    { t: NOW - 130 * 6e4, lvl: 'good', icon: 'package-check', text: 'POD signed: Kasi Fresh Foods, Tembisa. Delivered on time.', trip: null },
  );
  controlFeed.sort((a, b) => b.t - a.t);

  /* ---------- warehouse & service operations snapshots ---------- */
  const zones = [
    { name: 'Racking, Kempton Park', used: 4430, cap: 5200, unit: 'pallets' },
    { name: 'Bulk floor, Kempton Park', used: 1490, cap: 1800, unit: 'pallets' },
    { name: 'High-value cages (TAPA)', used: 221, cap: 240, unit: 'bays' },
    { name: 'Airport City, Cape Town', used: 1870, cap: 2600, unit: 'pallets' },
    { name: 'Container yard', used: 41, cap: 60, unit: 'TEU' },
  ];
  const occ = Math.round((zones.slice(0, 4).reduce((s, z) => s + z.used, 0) / zones.slice(0, 4).reduce((s, z) => s + z.cap, 0)) * 100);
  const OPS = {
    wh: { metrics: [['Occupancy', occ + '%', 'all sites'], ['Receipts today', '38', 'inbound loads'], ['Picks today', '2 914', 'order lines'], ['Cage bays', '221 / 240', 'TAPA Level A']], listTitle: 'Space by zone', list: zones.map((z) => ({ label: z.name, value: z.used, max: z.cap, text: `${z.used.toLocaleString('en-ZA')} / ${z.cap.toLocaleString('en-ZA')} ${z.unit}` })) },
    dist: { metrics: [['Drops today', '214', '11 vehicles'], ['On time', '96.4%', 'last 30 days'], ['Parcels MTD', '18 420', 'courier and next-day'], ['Cost per drop', 'R 412', 'average']], listTitle: 'Volume by mode this month', list: [['Full truck loads', 64], ['Less than truck load', 118], ['Consolidated', 142], ['Courier', 920], ['Same day', 186], ['Next day', 604], ['Economy road', 233], ['Air freight', 41]].map(([l, v]) => ({ label: l, value: v, max: 920, text: v.toLocaleString('en-ZA') + ' shipments' })) },
    ddl: { metrics: [['FTL loads MTD', '86', 'dedicated trucks'], ['Avg load', '24 pallets', 'per truck'], ['Trucks free today', '6 of 22', 'JHB and CPT'], ['Revenue per load', 'R 18 650', 'average']], listTitle: 'Busiest lanes this month', list: [['Johannesburg to Durban', 24], ['Germiston to Pretoria', 18], ['Johannesburg to Cape Town', 14], ['Johannesburg to Gaborone', 9], ['Johannesburg to Maputo', 7], ['Johannesburg to Richards Bay', 6]].map(([l, v]) => ({ label: l, value: v, max: 24, text: v + ' loads' })) },
    cont: { metrics: [['Containers MTD', '312', 'moved'], ['Sidelifter use', '81%', '4 units'], ['Turnaround', '3.4 h', 'port to site'], ['Repositioning jobs', '57', 'this month']], listTitle: 'Moves by container type', list: [['20ft dry', 118], ['40ft dry', 96], ['40ft high cube', 64], ['Reefer', 34]].map(([l, v]) => ({ label: l, value: v, max: 118, text: v + ' boxes' })) },
    xd: { metrics: [['Pallets MTD', '6 480', 'cross-docked'], ['Avg dwell', '9.6 h', 'dock to dock'], ['Under 24 h', '97.2%', 'target 95%'], ['Doors in use', '9 of 12', 'right now']], listTitle: 'Dwell time this month', list: [['Under 4 hours', 1480], ['4 to 8 hours', 2210], ['8 to 12 hours', 1630], ['12 to 24 hours', 980], ['Over 24 hours', 180]].map(([l, v]) => ({ label: l, value: v, max: 2210, text: v.toLocaleString('en-ZA') + ' pallets' })) },
    lh: { metrics: [['Loads MTD', '148', 'national and SADC'], ['Cross-border', '23%', 'of loads'], ['Own fleet', '71%', '29% broker'], ['Empty km', '11.8%', 'back-load gap']], listTitle: 'Top lanes this month', list: [['JHB to DBN', 41], ['JHB to CPT', 38], ['JHB to Harare', 12], ['JHB to Gaborone', 9], ['CPT to Windhoek', 8], ['JHB to Maputo', 7], ['JHB to Lusaka', 5]].map(([l, v]) => ({ label: l, value: v, max: 41, text: v + ' loads' })) },
    cpm: { metrics: [['Active projects', '5', '2 starting in Jan'], ['Billable hours', '612', 'this month'], ['Project margin', '31%', 'average'], ['On budget', '4 of 5', 'projects']], listTitle: 'Project progress', list: [['DC relocation, Isando Packaging', 72], ['WMS rollout, Jacaranda Cosmetics', 45], ['Mine expansion cargo, Kalahari', 88], ['Peak labour, Protea Home & Living', 60], ['Fleet takeover, Lekker Snacks', 18]].map(([l, v]) => ({ label: l, value: v, max: 100, text: v + '% done' })) },
  };

  BW.data = {
    NOW, TODAY, DAY, at, DOM, DIM, MON, MONTHS, MONTH_LABELS, THIS_MONTH,
    SERVICES, SVC, REPS, REP, repsFor, PERSONAS, STAGES, STAGE, ATYPES, CHANNELS, SOURCES,
    customers, CUST, deals, quotes, activities, leads, campaigns,
    revenue, revTotal, revTarget, revMTD, monthTarget, margin,
    PL, ROUTES, drivers, vehicles, trips, depotIdle, delivered, controlFeed, zones, occ, OPS,
    seed: { rint, rf, pick, chance },
  };
})();
