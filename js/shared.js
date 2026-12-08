/* Bridgewater Logistics CRM demo: store, shared cards, drawers and action forms. */
(function () {
  'use strict';
  const BW = window.BW, D = BW.data, U = BW.ui;
  const { esc, fmt, ic, av, chip, sw, stageChip } = U;
  const KEY = 'bwl-crm-demo-v1';
  const OPEN = ['enquiry', 'qualified', 'quoted', 'negotiation'];
  const ms = (off) => { const d = new Date(D.TODAY); d.setDate(1); d.setMonth(d.getMonth() + off); return d.getTime(); };

  /* ---------- store ---------- */
  const S = (BW.S = {
    OPEN, ms,
    state: { persona: 'mgmt' },
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return;
        const s = JSON.parse(raw);
        if (s.persona) S.state.persona = s.persona;
        if (s.day !== D.TODAY) return; // a new day starts with fresh demo data
        ['deals', 'leads', 'activities', 'quotes', 'campaigns'].forEach((k) => { if (Array.isArray(s[k])) D[k].splice(0, D[k].length, ...s[k]); });
        (s.added || []).forEach((c) => { if (!D.CUST[c.id]) { D.customers.push(c); D.CUST[c.id] = c; } });
        Object.entries(s.notes || {}).forEach(([id, n]) => { if (D.CUST[id]) D.CUST[id].notes = n; });
      } catch (e) { /* storage unavailable: run on the seeded data */ }
    },
    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          day: D.TODAY, persona: S.state.persona, deals: D.deals, leads: D.leads, activities: D.activities, quotes: D.quotes, campaigns: D.campaigns,
          added: D.customers.filter((c) => c.added), notes: Object.fromEntries(D.customers.filter((c) => c.notes).map((c) => [c.id, c.notes])),
        }));
      } catch (e) { /* ignore */ }
    },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } location.hash = '#/overview'; location.reload(); },
    persona() { return D.PERSONAS.find((p) => p.id === S.state.persona) || D.PERSONAS[0]; },
    meRep() { return S.state.persona === 'sales' ? D.REP.np : null; },
    isOpen: (d) => OPEN.includes(d.stage),
    sum: (arr, k = 'value') => arr.reduce((s, x) => s + (x[k] || 0), 0),
    weighted: (arr) => arr.reduce((s, d) => s + d.value * D.STAGE[d.stage].prob, 0),
    wonIn: (f, off) => { const a = ms(off), b = ms(off + 1); return D.deals.filter((d) => d.stage === 'won' && d.close >= a && d.close < b && f(d)); },
    stats(f, quota) {
      const open = D.deals.filter((d) => S.isOpen(d) && f(d));
      const won = S.wonIn(f, 0);
      const w6 = D.deals.filter((d) => d.stage === 'won' && d.close >= ms(-5) && f(d)).length;
      const l6 = D.deals.filter((d) => d.stage === 'lost' && d.close >= ms(-5) && f(d)).length;
      const wonMTD = S.sum(won);
      return { open, pipe: S.sum(open), weighted: S.weighted(open), wonMTD, wonN: won.length, quota, att: quota ? (wonMTD / quota) * 100 : 0, winRate: w6 + l6 ? (w6 / (w6 + l6)) * 100 : 0 };
    },
    custName: (id) => (D.CUST[id] ? D.CUST[id].name : 'Unknown customer'),
    first: (n) => String(n).split(' ')[0],
    nextId(prefix, list, key = 'id') { const n = list.reduce((m, x) => Math.max(m, +String(x[key]).replace(/\D/g, '').slice(-5) || 0), 0); return prefix + (n + 1); },
    custOptions: (filter) => D.customers.filter(filter || (() => true)).slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ v: c.id, l: c.name })),
    svcOptions: () => D.SERVICES.map((s) => ({ v: s.id, l: s.name })),
    repOptions: (svc) => (svc ? D.repsFor(svc) : D.REPS).map((r) => ({ v: r.id, l: r.name })),
  });

  /* ---------- deal card (board, overview) ---------- */
  S.dealCard = (d, o = {}) => {
    const c = D.CUST[d.cust], r = D.REP[d.owner], s = D.SVC[d.svc];
    return `<div class="deal" role="button" tabindex="0" data-tone="${d.stage}" data-id="${d.id}" data-act="deal" style="--i:${o.i || 0}">
      <div class="top"><span class="row" style="gap:7px">${sw(d.svc)}${esc(s.short)}${d.urgent ? `<span class="urgent">${ic('flame', 13)}Urgent</span>` : ''}</span>${o.dots ? `<button class="dots" data-act="deal-menu" data-id="${d.id}" aria-label="Move ${esc(d.title)}">${ic('ellipsis', 15)}</button>` : ''}</div>
      <div class="tt">${esc(d.title)}</div>
      <div class="co clip">${esc(c ? c.name : '')}</div>
      <div class="ft"><span><span class="v">${fmt.k(d.value)}</span><span class="st">&nbsp; close ${fmt.date(d.close)}</span></span>${av(r.name, 24)}</div>
    </div>`;
  };

  S.moveDeal = (id, stage) => {
    const d = D.deals.find((x) => x.id === id);
    if (!d || d.stage === stage) return;
    const prev = { stage: d.stage, close: d.close, touched: d.touched };
    d.stage = stage; d.touched = Date.now();
    if (stage === 'won' || stage === 'lost') d.close = Date.now();
    if (stage === 'lost' && !d.why) d.why = 'Price';
    S.save(); BW.app.refresh();
    const msg = stage === 'won' ? `Won: ${d.title}, ${fmt.k(d.value)}` : stage === 'lost' ? `Marked lost: ${d.title}` : `Moved to ${D.STAGE[stage].name}`;
    U.toast(msg, { label: 'Undo', fn: () => { Object.assign(d, prev); S.save(); BW.app.refresh(); } });
  };

  S.dealMenu = (id, anchor) => {
    const d = D.deals.find((x) => x.id === id);
    U.menu(anchor, [
      { head: 'Move to' },
      ...OPEN.map((st) => ({ label: D.STAGE[st].name, icon: 'arrow-right', on: d.stage === st, fn: () => S.moveDeal(id, st) })),
      '-',
      { label: 'Mark won', icon: 'trophy', fn: () => S.moveDeal(id, 'won') },
      { label: 'Mark lost', icon: 'x', fn: () => S.moveDeal(id, 'lost') },
      '-',
      { label: 'Open deal', icon: 'panel-right-open', fn: () => S.openDeal(id) },
      { label: 'Build a quote', icon: 'file-text', fn: () => S.quote({ deal: id }) },
    ], 'right');
  };

  /* ---------- deal drawer ---------- */
  const AICON = D.ATYPES;
  S.openDeal = (id) => {
    const d = D.deals.find((x) => x.id === id);
    if (!d) return;
    const c = D.CUST[d.cust], r = D.REP[d.owner], s = D.SVC[d.svc];
    const isOpen = S.isOpen(d);
    const cur = d.stage === 'won' ? 4 : OPEN.indexOf(d.stage);
    const steps = ['Enquiry', 'Qualified', 'Quoted', 'Negotiation', 'Won'].map((n, i) => `<div class="${i <= cur ? 'done' : i === cur + 1 && isOpen ? 'next' : ''}">${n}</div>`).join('');
    const q = D.quotes.filter((x) => x.deal === d.id).sort((a, b) => b.sent - a.sent)[0];
    const acts = D.activities.filter((a) => a.deal === d.id).sort((a, b) => b.when - a.when).slice(0, 8);
    const html = `<div class="hd">${stageChip(d.stage)}<span class="svcpill">${sw(d.svc)}${esc(s.short)}</span>${d.urgent ? chip('Urgent', 'red', 'flame') : ''}<span style="flex:1"></span><button class="iconbtn sm" data-close aria-label="Close">${ic('x', 16)}</button></div>
      <div class="bd">
        <div class="dim small mono">${d.id}</div>
        <h2 class="display" style="font-size:24px;margin:4px 0 8px;line-height:1.15">${esc(d.title)}</h2>
        <button class="rowlink" data-act="cust" data-id="${c.id}" style="padding:6px 4px">${av(c.name, 32)}<span class="grow"><b class="clip">${esc(c.name)}</b><span class="dim small">${esc(c.industry)}, ${esc(c.city)}</span></span>${ic('chevron-right', 16)}</button>
        <div class="between mt"><div><div class="big">${fmt.money(d.value)}</div><div class="muted small">${d.stage === 'won' ? `Won ${fmt.date(d.close)}` : d.stage === 'lost' ? `Lost ${fmt.date(d.close)}: ${esc(d.why || 'no reason logged')}` : `Expected close ${fmt.date(d.close)}, ${Math.round(D.STAGE[d.stage].prob * 100)}% likely`}</div></div><div class="row">${av(r.name, 36)}<div><b>${esc(r.name)}</b><div class="dim small">${esc(D.SVC[r.svc].short)}</div></div></div></div>
        <div class="steps mt" style="--n:5">${steps}</div>
        <h3>Details</h3>
        <div class="kv"><div><span>Source</span><b>${esc(d.source)}</b></div><div><span>Created</span><b>${fmt.date(d.created)}</b></div><div><span>Last touch</span><b>${fmt.rel(d.touched)}</b></div><div><span>Weighted value</span><b>${fmt.k(d.value * D.STAGE[d.stage].prob)}</b></div>${isOpen ? `<div style="grid-column:1/-1"><span>Next step</span><b>${esc(d.next)}</b></div>` : ''}</div>
        ${q ? `<h3>Quote</h3><div class="note between"><div><b class="mono">${esc(q.no)}</b>&nbsp; ${fmt.money(q.amount)}<div class="dim small">Sent ${fmt.rel(q.sent)}, valid to ${fmt.date(q.valid)}${q.views ? `, opened ${q.views}x` : ''}</div></div>${chip(q.status, U.QUOTE_TONE[q.status])}</div>` : ''}
        <h3>Activity</h3>
        <ul class="timeline">${acts.map((a) => `<li><span class="ico">${ic(AICON[a.type], 14)}</span><div class="grow"><div>${esc(a.subject)}</div><div class="dim small">${fmt.day(a.when)}, ${fmt.time(a.when)} · ${esc(S.first(D.REP[a.rep].name))}${a.done ? '' : ' · planned'}</div></div></li>`).join('')}<li><span class="ico">${ic('sparkles', 14)}</span><div><div>Deal created from ${esc(d.source.toLowerCase())}</div><div class="dim small">${fmt.day(d.created)}</div></div></li></ul>
      </div>
      <div class="act">${isOpen
        ? `<button class="btn sm" data-act="log-call" data-cust="${c.id}" data-deal="${d.id}">${ic('phone', 15)}Log call</button><button class="btn sm" data-act="whatsapp" data-cust="${c.id}">${ic('message-circle', 15)}WhatsApp</button><button class="btn sm" data-act="quote" data-deal="${d.id}">${ic('file-text', 15)}${q ? 'Revise quote' : 'Build quote'}</button><button class="btn sm acc" data-act="won" data-id="${d.id}">${ic('trophy', 15)}Mark won</button>`
        : `<button class="btn sm" data-act="reopen" data-id="${d.id}">${ic('undo-2', 15)}Reopen deal</button>`}</div>`;
    U.drawer(html, { label: d.title });
  };

  /* ---------- customer drawer ---------- */
  S.openCust = (id) => {
    const c = D.CUST[id];
    if (!c) return;
    const r = D.REP[c.owner];
    const open = D.deals.filter((d) => d.cust === c.id && S.isOpen(d));
    const loads = D.trips.filter((t) => t.cust === c.id && t.status !== 'delivered');
    const prospect = c.status === 'Prospect';
    const html = `<div class="hd">${chip(c.status, U.CUST_TONE[c.status])}${c.tier !== 'Standard' && !prospect ? chip(c.tier, c.tier === 'Key account' ? 'acc' : 'ghost', c.tier === 'Key account' ? 'star' : '') : ''}<span style="flex:1"></span><button class="iconbtn sm" data-close aria-label="Close">${ic('x', 16)}</button></div>
      <div class="bd">
        <div class="row" style="gap:14px">${av(c.name, 48)}<div style="min-width:0"><h2 class="display" style="font-size:23px;line-height:1.15">${esc(c.name)}</h2><div class="muted small">${esc(c.industry)}, ${esc(c.city)} · ${c.branch === 'CPT' ? 'Cape Town branch' : 'Kempton Park branch'}</div></div></div>
        <div class="svcs mt">${c.svcs.map((s) => `<span class="svcpill">${sw(s)}${esc(D.SVC[s].short)}</span>`).join('')}</div>
        ${prospect ? `<div class="note mt">${ic('sparkles', 14, 'style="display:inline;vertical-align:-2px"')} Prospect. ${open.length} open deal${open.length === 1 ? '' : 's'} worth ${fmt.k(S.sum(open))}.</div>` : `
        <div class="between mt"><div><div class="muted small">Revenue this year</div><div class="big">${fmt.money(c.ytd)}</div></div><div style="text-align:right"><div class="muted small">Last month</div><div class="mid">${fmt.k(c.monthly[11])}</div></div></div>
        <div class="cchart mt-s"></div>`}
        <h3>Account</h3>
        <div class="kv"><div><span>Account manager</span><b>${esc(r.name)}</b></div><div><span>Customer since</span><b>${c.since || 'Not yet'}</b></div><div><span>Payment terms</span><b>${esc(c.terms)}</b></div><div><span>Credit limit</span><b>${c.creditLimit ? fmt.k(c.creditLimit) : 'Not set'}</b></div>
        ${prospect ? '' : `<div><span>Outstanding</span><b>${fmt.money(c.outstanding)}</b></div><div><span>Overdue</span><b class="${c.overdueAmt ? 'bad' : 'good'}">${c.overdueAmt ? `${fmt.money(c.overdueAmt)}, ${c.overdueDays} days` : 'Nothing overdue'}</b></div>`}</div>
        <h3>Contacts</h3>
        <div>${c.contacts.map((p) => `<div class="contact">${av(p.name, 34)}<div class="grow"><b class="clip">${esc(p.name)}</b><span class="dim small clip">${esc(p.role)} · ${esc(p.phone)}</span></div><button class="iconbtn sm" data-act="call-contact" data-name="${esc(p.name)}" data-phone="${esc(p.phone)}" aria-label="Call ${esc(p.name)}">${ic('phone', 15)}</button><button class="iconbtn sm" data-act="whatsapp" data-cust="${c.id}" aria-label="WhatsApp ${esc(p.name)}">${ic('message-circle', 15)}</button><button class="iconbtn sm" data-act="email-contact" data-email="${esc(p.email)}" aria-label="Email ${esc(p.name)}">${ic('mail', 15)}</button></div>`).join('')}</div>
        ${open.length ? `<h3>Open deals</h3>${open.map((d) => `<button class="rowlink" data-act="deal" data-id="${d.id}"><span class="ico">${ic(D.SVC[d.svc].icon, 15)}</span><span class="grow"><b class="clip">${esc(d.title)}</b><span class="dim small">${D.STAGE[d.stage].name} · close ${fmt.date(d.close)}</span></span><span class="r"><b>${fmt.k(d.value)}</b></span></button>`).join('')}` : ''}
        ${loads.length ? `<h3>On the road now</h3>${loads.map((t) => `<a class="rowlink" href="#/fleet/${t.id}" data-close><span class="ico">${ic('truck', 15)}</span><span class="grow"><b class="clip">${esc(t.cargo)}</b><span class="dim small">${t.id} · ${esc(D.ROUTES[t.route].from)} to ${esc(D.ROUTES[t.route].to)}</span></span>${U.tripChip(t.status)}</a>`).join('')}` : ''}
        <h3>Notes</h3>
        <textarea class="inp" rows="3" id="custNote" placeholder="Add a note for the team">${esc(c.notes)}</textarea>
        <div class="row mt-s" style="justify-content:flex-end"><button class="btn xs" data-act="save-note" data-id="${c.id}">${ic('check', 13)}Save note</button></div>
      </div>
      <div class="act"><button class="btn sm" data-act="log-call" data-cust="${c.id}">${ic('phone', 15)}Log call</button><button class="btn sm" data-act="visit" data-cust="${c.id}">${ic('calendar-plus', 15)}Book visit</button><button class="btn sm" data-act="whatsapp" data-cust="${c.id}">${ic('message-circle', 15)}WhatsApp</button><button class="btn sm acc" data-act="quote" data-cust="${c.id}">${ic('file-text', 15)}New quote</button></div>`;
    const box = U.drawer(html, { label: c.name });
    const el = box.querySelector('.cchart');
    if (el) U.bars(el, { labels: D.MONTH_LABELS, values: c.monthly, color: 'var(--acc)', name: 'Revenue', height: 150, hiLast: true, aria: `${c.name} revenue by month` });
  };

  /* ---------- lead drawer ---------- */
  S.openLead = (id) => {
    const l = D.leads.find((x) => x.id === id);
    if (!l) return;
    const camp = D.campaigns.find((c) => c.id === l.camp);
    const html = `<div class="hd">${chip(l.status, U.LEAD_TONE[l.status])}<span class="svcpill">${sw(l.svc)}${esc(D.SVC[l.svc].short)}</span><span style="flex:1"></span><button class="iconbtn sm" data-close aria-label="Close">${ic('x', 16)}</button></div>
      <div class="bd">
        <div class="row" style="gap:14px">${av(l.company, 46)}<div><h2 class="display" style="font-size:22px">${esc(l.company)}</h2><div class="muted small">${esc(l.contact)} · received ${fmt.ago(l.created)}</div></div></div>
        <div class="note mt">“${esc(l.msg)}”</div>
        <h3>Details</h3>
        <div class="kv"><div><span>Phone</span><b>${esc(l.phone)}</b></div><div><span>Email</span><b class="clip">${esc(l.email)}</b></div><div><span>Channel</span><b>${esc(l.channel)}</b></div><div><span>Campaign</span><b>${camp ? esc(camp.name) : 'Organic'}</b></div><div><span>Estimated value</span><b>${fmt.k(l.est)}</b></div><div><span>Assigned to</span><b>${l.rep ? esc(D.REP[l.rep].name) : 'Nobody yet'}</b></div><div><span>First reply</span><b>${l.status === 'New' ? 'Waiting' : fmt.dur(l.firstReply)}</b></div></div>
      </div>
      <div class="act"><button class="btn sm" data-act="call-contact" data-name="${esc(l.contact)}" data-phone="${esc(l.phone)}">${ic('phone', 15)}Call</button>${['Converted', 'Disqualified'].includes(l.status) ? '' : `<button class="btn sm" data-act="lead-dq" data-id="${l.id}">${ic('x', 15)}Disqualify</button><button class="btn sm acc" data-act="lead-convert" data-id="${l.id}">${ic('sparkles', 15)}Convert to deal</button>`}</div>`;
    U.drawer(html, { label: l.company });
  };

  S.convertLead = (id) => {
    const l = D.leads.find((x) => x.id === id);
    if (!l) return;
    let c = D.customers.find((x) => x.name === l.company);
    if (!c) {
      const [f, ...rest] = l.contact.split(' ');
      c = { id: S.nextId('C', D.customers), name: l.company, industry: 'New business', city: 'Gauteng', primary: l.svc, svcs: [l.svc], status: 'Prospect', owner: l.rep || D.repsFor(l.svc)[0].id,
        contacts: [{ name: l.contact, role: 'Main contact', phone: l.phone, email: l.email }], branch: 'JHB', since: null, rev: {}, monthly: D.MONTHS.map(() => 0), mtd: 0, ytd: 0,
        terms: '30 days', creditLimit: 0, outstanding: 0, overdueAmt: 0, overdueDays: 0, lastLoad: null, notes: `Converted from ${l.channel} lead (${f} ${rest.join(' ')}).`, tier: 'Standard', added: true };
      D.customers.push(c); D.CUST[c.id] = c;
    }
    const d = { id: S.nextId('D-', D.deals), title: l.msg.length > 48 ? `${D.SVC[l.svc].short} enquiry from ${l.company.split(' ')[0]}` : l.msg.replace(/\.$/, ''), cust: c.id, svc: l.svc, owner: l.rep || D.repsFor(l.svc)[0].id, stage: 'enquiry', value: l.est, created: Date.now(), close: Date.now() + 30 * D.DAY, touched: Date.now(), next: 'Call back to scope volumes', source: l.channel === 'Website' ? 'Website enquiry' : l.channel, urgent: false };
    D.deals.push(d);
    l.status = 'Converted'; l.rep = d.owner;
    S.save(); U.closeLayer(); BW.app.refresh();
    U.toast(`${l.company} is now a deal for ${S.first(D.REP[d.owner].name)}`, { label: 'Open deal', fn: () => S.openDeal(d.id) });
  };

  /* ---------- quote builder with simple per-service pricing ---------- */
  const LANES = Object.values(D.ROUTES).filter((r) => r.km > 150).map((r) => ({ v: r.id, l: `${r.from.replace(' depot', '')} to ${r.to}${r.border ? ' (cross-border)' : ''}, ${r.km} km` }));
  const N = (v, k) => Math.max(0, +v[k] || 0);
  const PRICING = {
    wh: {
      fields: [
        { k: 'stype', label: 'Storage type', type: 'select', value: 'rack', options: [{ v: 'rack', l: 'Racked pallet, R 38 a week' }, { v: 'bulk', l: 'Bulk floor, R 32 a week' }, { v: 'cage', l: 'High-value cage (TAPA), R 95 a week' }] },
        { k: 'pallets', label: 'Pallet positions', type: 'number', value: 300, min: 1 },
        { k: 'moves', label: 'Pallets in and out a month', type: 'number', value: 400, min: 0 },
        { k: 'picks', label: 'Pick lines a month', type: 'number', value: 2500, min: 0 },
        { k: 'months', label: 'Contract length, months', type: 'number', value: 12, min: 1 },
      ],
      calc: (v) => { const rate = { rack: 38, bulk: 32, cage: 95 }[v.stype] || 38; const a = N(v, 'pallets') * rate * 4.33, b = N(v, 'moves') * 28, c = N(v, 'picks') * 4.5; return { m: a + b + c, months: N(v, 'months') || 12, how: `Storage ${fmt.k(a)}, handling ${fmt.k(b)}, picking ${fmt.k(c)} a month` }; },
      title: (v) => `${N(v, 'pallets')} pallet positions, ${({ rack: 'racked', bulk: 'bulk floor', cage: 'high-value cages' })[v.stype]}`,
    },
    dist: {
      fields: [
        { k: 'mode', label: 'Service level', type: 'select', value: 'nextday', options: [{ v: 'courier', l: 'Courier, R 145 a shipment' }, { v: 'sameday', l: 'Same day, R 420' }, { v: 'nextday', l: 'Next day, R 210' }, { v: 'economy', l: 'Economy road freight, R 380' }, { v: 'ltl', l: 'Less than truck load, R 2 400' }, { v: 'consol', l: 'Consolidated, R 1 650' }, { v: 'ftl', l: 'Full truck load, R 14 500' }, { v: 'air', l: 'Air freight, R 980' }] },
        { k: 'zone', label: 'Delivery area', type: 'select', value: '1', options: [{ v: '1', l: 'Gauteng' }, { v: '1.6', l: 'Major cities' }, { v: '2.1', l: 'Regional and outlying' }] },
        { k: 'ships', label: 'Shipments a month', type: 'number', value: 600, min: 1 },
        { k: 'months', label: 'Contract length, months', type: 'number', value: 12, min: 1 },
      ],
      calc: (v) => { const base = { courier: 145, sameday: 420, nextday: 210, economy: 380, ltl: 2400, consol: 1650, ftl: 14500, air: 980 }[v.mode] || 210; const per = base * (+v.zone || 1) * 1.08; return { m: per * N(v, 'ships'), months: N(v, 'months') || 12, how: `${fmt.money(per)} a shipment incl. 8% fuel levy` }; },
      title: (v) => `${({ courier: 'Courier', sameday: 'Same-day', nextday: 'Next-day', economy: 'Economy road freight', ltl: 'LTL', consol: 'Consolidated', ftl: 'FTL', air: 'Air freight' })[v.mode]} distribution, ${N(v, 'ships')} a month`,
    },
    ddl: {
      fields: [
        { k: 'lane', label: 'Lane', type: 'select', value: 'jhb-dbn', options: LANES },
        { k: 'truck', label: 'Vehicle', type: 'select', value: '26', options: [{ v: '26', l: 'Superlink 34t, R 26 a km' }, { v: '22', l: 'Reefer 14t, R 22 a km' }, { v: '15', l: 'Rigid 8t, R 15 a km' }] },
        { k: 'loads', label: 'Loads a month', type: 'number', value: 8, min: 1 },
        { k: 'months', label: 'Contract length, months', type: 'number', value: 12, min: 1 },
      ],
      calc: (v) => { const r = D.ROUTES[v.lane]; const per = r.km * (+v.truck || 26) + 1200 + (r.border ? 4500 : 0); return { m: per * N(v, 'loads'), months: N(v, 'months') || 12, how: `${fmt.money(per)} a load over ${r.km} km${r.border ? ', incl. border admin' : ''}` }; },
      title: (v) => `Dedicated loads, ${D.ROUTES[v.lane].from.replace(' depot', '')} to ${D.ROUTES[v.lane].to}`,
    },
    cont: {
      fields: [
        { k: 'mtype', label: 'Move type', type: 'select', value: 'port', options: [{ v: 'port', l: 'Port or terminal to depot' }, { v: 'repo', l: 'Yard repositioning' }, { v: 'site', l: 'Site drop with sidelifter' }, { v: 'abn', l: 'Abnormal, low bed' }] },
        { k: 'box', label: 'Container', type: 'select', value: '1', options: [{ v: '1', l: '20ft dry' }, { v: '1.15', l: '40ft dry' }, { v: '1.2', l: '40ft high cube' }, { v: '1.35', l: 'Reefer' }] },
        { k: 'km', label: 'Distance one way, km', type: 'number', value: 40, min: 1 },
        { k: 'boxes', label: 'Containers a month', type: 'number', value: 30, min: 1 },
        { k: 'months', label: 'Contract length, months', type: 'number', value: 12, min: 1 },
      ],
      calc: (v) => { const base = { port: 2800, repo: 1400, site: 3900, abn: 9800 }[v.mtype] || 2800; const per = (base + N(v, 'km') * 24) * (+v.box || 1); return { m: per * N(v, 'boxes'), months: N(v, 'months') || 12, how: `${fmt.money(per)} a container move` }; },
      title: (v) => `${({ port: 'Terminal to depot', repo: 'Yard repositioning', site: 'Sidelifter site drops', abn: 'Abnormal low bed moves' })[v.mtype]}, ${N(v, 'boxes')} boxes a month`,
    },
    xd: {
      fields: [
        { k: 'pw', label: 'Pallets a week', type: 'number', value: 400, min: 1 },
        { k: 'dwell', label: 'Turnaround', type: 'select', value: '65', options: [{ v: '65', l: 'Under 8 hours, R 65 a pallet' }, { v: '85', l: '8 to 24 hours, R 85 a pallet' }] },
        { k: 'dest', label: 'Outbound destinations', type: 'number', value: 6, min: 1 },
        { k: 'label', label: 'Labelling and sorting', type: 'select', value: '1', options: [{ v: '1', l: 'Yes, R 6 a pallet' }, { v: '0', l: 'No' }] },
        { k: 'months', label: 'Contract length, months', type: 'number', value: 12, min: 1 },
      ],
      calc: (v) => { const wk = N(v, 'pw') * ((+v.dwell || 65) + (+v.label ? 6 : 0)) + N(v, 'dest') * 450; return { m: wk * 4.33, months: N(v, 'months') || 12, how: `${fmt.money(wk)} a week` }; },
      title: (v) => `Cross-dock, ${N(v, 'pw')} pallets a week to ${N(v, 'dest')} DCs`,
    },
    lh: {
      fields: [
        { k: 'lane', label: 'Lane', type: 'select', value: 'jhb-cpt', options: LANES },
        { k: 'truck', label: 'Vehicle', type: 'select', value: '27.5', options: [{ v: '27.5', l: 'Superlink tautliner 34t, R 27.50 a km' }, { v: '31', l: 'Sidelifter 36t, R 31 a km' }, { v: '24.5', l: 'Broker division, R 24.50 a km' }] },
        { k: 'loads', label: 'Loads a month', type: 'number', value: 12, min: 1 },
        { k: 'months', label: 'Contract length, months', type: 'number', value: 12, min: 1 },
      ],
      calc: (v) => { const r = D.ROUTES[v.lane]; const per = r.km * (+v.truck || 27.5) + (r.border ? 4500 : 0); return { m: per * N(v, 'loads'), months: N(v, 'months') || 12, how: `${fmt.money(per)} a load over ${r.km} km${r.border ? ', incl. border admin' : ''}` }; },
      title: (v) => `Line haul, ${D.ROUTES[v.lane].from.replace(' depot', '')} to ${D.ROUTES[v.lane].to}, ${N(v, 'loads')} loads a month`,
    },
    cpm: {
      fields: [
        { k: 'scope', label: 'Scope', type: 'select', value: 'reloc', options: [{ v: 'reloc', l: 'Warehouse relocation' }, { v: 'wms', l: 'DC layout and WMS rollout' }, { v: 'inhouse', l: 'In-house logistics management' }, { v: 'cargo', l: 'Project cargo' }] },
        { k: 'cdays', label: 'Consultant days', type: 'number', value: 20, min: 0 },
        { k: 'crew', label: 'Labour crew days', type: 'number', value: 12, min: 0 },
        { k: 'equip', label: 'Equipment hire, rand', type: 'number', value: 45000, min: 0 },
      ],
      calc: (v) => { const a = N(v, 'cdays') * 9800, b = N(v, 'crew') * 6200, c = N(v, 'equip'); return { m: a + b + c, months: 1, how: `Consultants ${fmt.k(a)}, labour ${fmt.k(b)}, equipment ${fmt.k(c)}` }; },
      title: (v) => ({ reloc: 'Warehouse relocation project', wms: 'DC layout and WMS rollout', inhouse: 'In-house logistics management', cargo: 'Project cargo' })[v.scope],
    },
  };

  S.quote = (o = {}) => {
    const deal = o.deal ? D.deals.find((x) => x.id === o.deal) : null;
    const svc = o.svc || (deal ? deal.svc : o.cust ? D.CUST[o.cust].primary : (S.meRep() ? S.meRep().svc : 'wh'));
    const cust = o.custVal || (deal ? deal.cust : o.cust) || '';
    const P = PRICING[svc];
    const fields = [
      { k: 'cust', label: 'Customer', type: 'select', value: cust, options: [{ v: '', l: 'Choose a customer' }, ...S.custOptions()], required: true },
      { k: 'svc', label: 'Service', type: 'select', value: svc, options: S.svcOptions() },
      ...P.fields.map((f) => ({ ...f, value: o.keep && o.keep[f.k] != null ? o.keep[f.k] : f.value })),
      { k: 'disc', label: 'Discount %', type: 'number', value: 0, min: 0 },
    ];
    U.form({
      title: deal ? 'Revise quote' : 'New quote', sub: deal ? `${deal.title}, ${S.custName(deal.cust)}` : `${D.SVC[svc].name} pricing. Rates are demo figures.`,
      fields, submit: 'Send quote', icon: 'send', wide: true,
      after: '<div class="quote-total"><div><div class="muted small">Monthly value</div><div class="big tnum" data-q="m">R 0</div><div class="dim small" data-q="h"></div></div><div style="text-align:right"><div class="muted small">Contract value</div><div class="mid tnum" data-q="c">R 0</div><div class="dim small" data-q="t"></div></div></div>',
      onInput: (v, box) => {
        if (v.svc !== svc) { U.closeLayer(); S.quote({ svc: v.svc, custVal: v.cust, deal: deal && deal.svc === v.svc ? deal.id : null }); return; }
        const r = P.calc(v), k = 1 - Math.min(50, N(v, 'disc')) / 100;
        box.querySelector('[data-q=m]').textContent = fmt.money(r.m * k);
        box.querySelector('[data-q=h]').textContent = r.how;
        box.querySelector('[data-q=c]').textContent = fmt.money(r.m * k * r.months);
        box.querySelector('[data-q=t]').textContent = r.months > 1 ? `${r.months} months` : 'once-off project';
      },
      onSubmit: (v) => {
        const r = P.calc(v), k = 1 - Math.min(50, N(v, 'disc')) / 100;
        const amount = Math.round((r.m * k * r.months) / 100) * 100;
        const c = D.CUST[v.cust];
        let d = deal && deal.svc === v.svc ? deal : null;
        const owner = d ? d.owner : (S.meRep() && S.meRep().svc === v.svc ? S.meRep().id : (D.REP[c.owner].svc === v.svc ? c.owner : D.repsFor(v.svc)[0].id));
        if (d) { d.value = amount; d.touched = Date.now(); if (OPEN.indexOf(d.stage) < 2) d.stage = 'quoted'; d.next = 'Follow up on quote'; }
        else {
          d = { id: S.nextId('D-', D.deals), title: P.title(v), cust: c.id, svc: v.svc, owner, stage: 'quoted', value: amount, created: Date.now(), close: Date.now() + 21 * D.DAY, touched: Date.now(), next: 'Follow up on quote', source: 'Existing customer', urgent: false };
          D.deals.push(d);
        }
        const no = 'Q-' + String(new Date(D.TODAY).getFullYear()).slice(2) + '-0' + (D.quotes.reduce((m, q) => Math.max(m, +q.no.slice(-3)), 0) + 1);
        D.quotes.push({ no, deal: d.id, cust: c.id, svc: v.svc, owner, amount, sent: Date.now(), valid: Date.now() + 30 * D.DAY, status: 'Sent', views: 0 });
        D.activities.push({ id: S.nextId('A', D.activities), rep: owner, type: 'email', deal: d.id, cust: c.id, when: Date.now(), dur: 10, subject: `Sent quote ${no} to ${S.first(c.contacts[0].name)}`, done: true });
        S.save(); BW.app.refresh();
        U.toast(`Quote ${no} for ${fmt.k(amount)} sent to ${c.contacts[0].name}`, { label: 'Open deal', fn: () => S.openDeal(d.id) });
      },
    });
  };

  /* ---------- other action forms ---------- */
  const nowLocal = () => { const d = new Date(Date.now() + 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const parseWhen = (date, time) => { const [y, m, d] = date.split('-').map(Number); const [h, mi] = (time || '09:00').split(':').map(Number); return new Date(y, m - 1, d, h, mi).getTime(); };

  S.newLead = () => U.form({
    title: 'New enquiry', sub: 'Log a call-in, walk-in or email enquiry. It lands in the marketing inbox.', icon: 'inbox', submit: 'Add enquiry',
    fields: [
      { k: 'company', label: 'Company', required: true, placeholder: 'e.g. Jet Park Foods' },
      { k: 'contact', label: 'Contact person', required: true },
      { k: 'phone', label: 'Phone', type: 'tel', placeholder: '082 000 0000' },
      { k: 'email', label: 'Email', type: 'email' },
      { k: 'svc', label: 'Interested in', type: 'select', value: 'wh', options: S.svcOptions() },
      { k: 'channel', label: 'How they found us', type: 'select', value: 'Website', options: D.CHANNELS },
      { k: 'rep', label: 'Assign to', type: 'select', value: '', options: [{ v: '', l: 'Leave unassigned' }, ...S.repOptions()] },
      { k: 'est', label: 'Estimated value, rand', type: 'number', value: 250000 },
      { k: 'msg', label: 'What do they need?', type: 'textarea', full: true, required: true },
    ],
    onSubmit: (v) => {
      D.leads.unshift({ id: S.nextId('L', D.leads), company: v.company, contact: v.contact, phone: v.phone || '', email: v.email || '', channel: v.channel, camp: null, svc: v.svc, msg: v.msg, created: Date.now(), status: v.rep ? 'Contacted' : 'New', rep: v.rep || null, est: +v.est || 0, firstReply: v.rep ? 5 : 0 });
      S.save(); BW.app.refresh();
      U.toast(`Enquiry from ${v.company} added${v.rep ? ` for ${S.first(D.REP[v.rep].name)}` : ''}`, { label: 'View inbox', fn: () => { location.hash = '#/marketing'; } });
    },
  });

  S.logCall = (o = {}) => U.form({
    title: 'Log a call', sub: 'Saved to the customer timeline.', icon: 'phone', submit: 'Log call',
    fields: [
      { k: 'cust', label: 'Customer', type: 'select', value: o.cust || '', options: [{ v: '', l: 'Choose a customer' }, ...S.custOptions()], required: true },
      { k: 'outcome', label: 'Outcome', type: 'select', value: 'Spoke to contact', options: ['Spoke to contact', 'Left a voicemail', 'No answer', 'Asked for a quote', 'Booked a site visit'] },
      { k: 'notes', label: 'Notes', type: 'textarea', full: true, placeholder: 'Volumes, lanes, decision makers, next step' },
      { k: 'follow', label: 'Follow up on', type: 'date', value: nowLocal() },
      { k: 'ftime', label: 'At', type: 'time', value: '10:00' },
    ],
    onSubmit: (v) => {
      const c = D.CUST[v.cust];
      const deal = o.deal || (D.deals.find((d) => d.cust === c.id && S.isOpen(d)) || {}).id || null;
      const rep = (S.meRep() || D.REP[deal ? D.deals.find((d) => d.id === deal).owner : c.owner]).id;
      D.activities.push({ id: S.nextId('A', D.activities), rep, type: 'call', deal, cust: c.id, when: Date.now(), dur: 15, subject: `${v.outcome}: ${c.contacts[0].name}${v.notes ? `. ${v.notes}` : ''}`, done: true });
      if (v.follow) D.activities.push({ id: S.nextId('A', D.activities), rep, type: 'call', deal, cust: c.id, when: parseWhen(v.follow, v.ftime), dur: 15, subject: `Follow up with ${S.first(c.contacts[0].name)} at ${c.name}`, done: false });
      if (deal) { const d = D.deals.find((x) => x.id === deal); d.touched = Date.now(); }
      S.save(); BW.app.refresh();
      U.toast(`Call logged for ${c.name}${v.follow ? `, follow-up ${fmt.rel(parseWhen(v.follow, v.ftime))}` : ''}`);
    },
  });

  S.bookVisit = (o = {}) => U.form({
    title: 'Book a site visit', sub: 'Adds to the rep’s agenda and sends the customer a calendar invite (demo).', icon: 'calendar-plus', submit: 'Book visit',
    fields: [
      { k: 'cust', label: 'Customer', type: 'select', value: o.cust || '', options: [{ v: '', l: 'Choose a customer' }, ...S.custOptions()], required: true },
      { k: 'rep', label: 'Who goes', type: 'select', value: S.meRep() ? S.meRep().id : (o.cust ? D.CUST[o.cust].owner : 'np'), options: S.repOptions() },
      { k: 'date', label: 'Date', type: 'date', value: nowLocal(), required: true },
      { k: 'time', label: 'Time', type: 'time', value: '10:00' },
      { k: 'what', label: 'Purpose', type: 'select', value: 'Site visit', options: ['Site visit', 'Warehouse tour at Kempton Park', 'Warehouse tour at Airport City', 'Rate review meeting', 'Contract signing'], full: true },
    ],
    onSubmit: (v) => {
      const c = D.CUST[v.cust], when = parseWhen(v.date, v.time);
      const deal = (D.deals.find((d) => d.cust === c.id && S.isOpen(d)) || {}).id || null;
      D.activities.push({ id: S.nextId('A', D.activities), rep: v.rep, type: 'visit', deal, cust: c.id, when, dur: 90, subject: `${v.what}, ${c.name}`, done: false });
      S.save(); BW.app.refresh();
      U.toast(`${v.what} booked for ${fmt.day(when)} at ${fmt.time(when)}`);
    },
  });

  const WA = {
    eta: (c) => { const t = D.trips.find((x) => x.cust === c.id && x.status !== 'delivered'); return t ? `Hi ${S.first(c.contacts[0].name)}, your load ${t.id} (${t.cargo}) is on its way from ${D.ROUTES[t.route].from}. We will send live tracking and the POD as soon as it is signed. Bridgewater Logistics` : `Hi ${S.first(c.contacts[0].name)}, a quick update from Bridgewater Logistics: your next load is scheduled and we will share live tracking once it departs.`; },
    quote: (c) => `Hi ${S.first(c.contacts[0].name)}, just checking that you received our quote. Happy to walk you through the rates or adjust volumes. When suits you for a quick call?`,
    pod: (c) => `Hi ${S.first(c.contacts[0].name)}, your delivery has been signed for. The electronic POD is in your inbox. Thank you for moving with Bridgewater Logistics.`,
    custom: (c) => `Hi ${S.first(c.contacts[0].name)}, `,
  };
  S.whatsapp = (o = {}) => {
    const first = o.cust || '';
    U.form({
      title: 'WhatsApp a customer', sub: 'Messages go out from the Bridgewater business number (demo, nothing is sent).', icon: 'send', submit: 'Send message',
      fields: [
        { k: 'cust', label: 'Customer', type: 'select', value: first, options: [{ v: '', l: 'Choose a customer' }, ...S.custOptions((c) => c.status !== 'Prospect' || true)], required: true },
        { k: 'tpl', label: 'Template', type: 'select', value: 'eta', options: [{ v: 'eta', l: 'Load ETA update' }, { v: 'quote', l: 'Quote follow-up' }, { v: 'pod', l: 'POD confirmation' }, { v: 'custom', l: 'Write my own' }] },
        { k: 'msg', label: 'Message', type: 'textarea', rows: 5, full: true, required: true },
      ],
      onInput: (v, box) => {
        const ta = box.querySelector('[name=msg]');
        const key = v.cust + '|' + v.tpl;
        if (v.cust && ta.dataset.k !== key) { ta.value = WA[v.tpl](D.CUST[v.cust]); ta.dataset.k = key; }
      },
      onSubmit: (v) => {
        const c = D.CUST[v.cust];
        D.activities.push({ id: S.nextId('A', D.activities), rep: (S.meRep() || D.REP[c.owner]).id, type: 'whatsapp', deal: null, cust: c.id, when: Date.now(), dur: 5, subject: `WhatsApp to ${c.contacts[0].name}: ${v.msg.slice(0, 60)}${v.msg.length > 60 ? '...' : ''}`, done: true });
        S.save(); BW.app.refresh();
        U.toast(`WhatsApp sent to ${c.contacts[0].name} (demo)`);
      },
    });
  };

  S.dispatch = () => {
    const busy = new Set(D.trips.filter((t) => t.status !== 'delivered').map((t) => t.driver));
    const free = D.drivers.filter((d) => !busy.has(d.id));
    U.form({
      title: 'Dispatch a load', sub: 'Creates a waybill, books the truck and SMSes the driver (demo).', icon: 'truck', submit: 'Dispatch',
      fields: [
        { k: 'cust', label: 'Customer', type: 'select', value: '', options: [{ v: '', l: 'Choose a customer' }, ...S.custOptions((c) => c.status !== 'Prospect')], required: true },
        { k: 'svc', label: 'Service', type: 'select', value: 'ddl', options: S.svcOptions().filter((s) => s.v !== 'cpm' && s.v !== 'wh') },
        { k: 'route', label: 'Route', type: 'select', value: 'jhb-dbn', options: Object.values(D.ROUTES).map((r) => ({ v: r.id, l: `${r.from.replace(' depot', '')} to ${r.to} (${r.km} km)` })) },
        { k: 'vtype', label: 'Vehicle', type: 'select', value: 'Superlink tautliner, 34t', options: ['Superlink tautliner, 34t', 'Sidelifter, Steelbro SB362', 'Rigid 8t curtain side', 'Reefer 14t', 'Pantech 4t', '1t bakkie'] },
        { k: 'driver', label: 'Driver', type: 'select', value: free[0] ? free[0].id : '', options: free.map((d) => ({ v: d.id, l: `${d.name} (${d.branch})` })), required: true },
        { k: 'pallets', label: 'Pallets', type: 'number', value: 20, min: 1 },
        { k: 'cargo', label: 'Cargo description', full: true, required: true, placeholder: 'e.g. Mixed FMCG, 20 pallets' },
      ],
      onSubmit: (v) => {
        const r = D.ROUTES[v.route];
        const id = 'WB-' + (D.trips.reduce((m, t) => Math.max(m, +t.id.slice(3)), 48200) + 1);
        const reg = `${'HJKLMNPRSTVWXY'[Math.floor(Math.random() * 14)]}${'BCDFGHJKLMN'[Math.floor(Math.random() * 11)]} ${10 + Math.floor(Math.random() * 89)} ${'PRSTVW'[Math.floor(Math.random() * 6)]}${'BCDFG'[Math.floor(Math.random() * 5)]} GP`;
        const avg = r.km < 120 ? 38 : 74;
        D.trips.push({ id, route: v.route, cust: v.cust, svc: v.svc, cargo: v.cargo, driver: v.driver, vehicle: reg, vlabel: v.vtype, vmake: 'Volvo FH 440', status: 'loading', progress: 0, departed: null, planned: Date.now() + 40 * 6e4 + (r.km / avg) * 36e5, delayMin: 0, avg, speed: 0, fuel: 96, driveMin: 0, pallets: +v.pallets || 1, weight: Math.min(34, (+v.pallets || 1) * 1.1), value: 900000, temp: /Reefer/.test(v.vtype) ? 3 : null, delayWhy: '', borderWait: 0, fresh: true });
        BW.app.refresh();
        U.toast(`${id} booked. ${D.drivers.find((d) => d.id === v.driver).name} has the waybill by SMS.`, { label: 'Track', fn: () => { location.hash = '#/fleet/' + id; } });
      },
    });
  };

  S.newCampaign = () => U.form({
    title: 'New campaign', sub: 'Track spend, leads and won revenue per campaign.', icon: 'megaphone', submit: 'Create campaign',
    fields: [
      { k: 'name', label: 'Campaign name', required: true, full: true, placeholder: 'e.g. Festive season overflow storage' },
      { k: 'channel', label: 'Channel', type: 'select', value: 'Google Ads', options: D.CHANNELS },
      { k: 'svc', label: 'Service promoted', type: 'select', value: 'wh', options: S.svcOptions() },
      { k: 'budget', label: 'Budget, rand', type: 'number', value: 25000, min: 0 },
      { k: 'status', label: 'Status', type: 'select', value: 'Live', options: ['Live', 'Draft'] },
    ],
    onSubmit: (v) => {
      const c = { id: S.nextId('cp', D.campaigns), name: v.name, channel: v.channel, svc: v.svc, status: v.status, budget: +v.budget || 0, start: Date.now(), spend: 0, clicks: 0, reach: 0 };
      D.campaigns.unshift(c); BW.S.state.camp = c.id;
      S.save(); BW.app.refresh();
      U.toast(`Campaign “${v.name}” created`);
    },
  });

  S.newDeal = (o = {}) => U.form({
    title: 'New deal', sub: 'Adds a card to the pipeline.', icon: 'plus', submit: 'Add deal',
    fields: [
      { k: 'title', label: 'What are they buying?', required: true, full: true, placeholder: 'e.g. 200 pallet positions, Kempton Park' },
      { k: 'cust', label: 'Customer', type: 'select', value: o.cust || '', options: [{ v: '', l: 'Choose a customer' }, ...S.custOptions()], required: true },
      { k: 'svc', label: 'Service', type: 'select', value: o.svc || 'wh', options: S.svcOptions() },
      { k: 'owner', label: 'Owner', type: 'select', value: o.owner || (S.meRep() ? S.meRep().id : 'np'), options: S.repOptions() },
      { k: 'stage', label: 'Stage', type: 'select', value: 'enquiry', options: OPEN.map((s) => ({ v: s, l: D.STAGE[s].name })) },
      { k: 'value', label: 'Value, rand', type: 'number', value: 250000, min: 0 },
      { k: 'close', label: 'Expected close', type: 'date', value: nowLocal() },
    ],
    onSubmit: (v) => {
      const d = { id: S.nextId('D-', D.deals), title: v.title, cust: v.cust, svc: v.svc, owner: v.owner, stage: v.stage, value: +v.value || 0, created: Date.now(), close: parseWhen(v.close, '12:00'), touched: Date.now(), next: 'Call back to scope volumes', source: 'Existing customer', urgent: false };
      D.deals.push(d); S.save(); BW.app.refresh();
      U.toast(`Deal added to ${D.STAGE[v.stage].name}`, { label: 'Open', fn: () => S.openDeal(d.id) });
    },
  });

  S.addCustomer = () => U.form({
    title: 'Add customer', sub: 'New accounts start as prospects.', icon: 'building-2', submit: 'Add customer',
    fields: [
      { k: 'name', label: 'Company name', required: true },
      { k: 'industry', label: 'Industry', type: 'select', value: 'Retail', options: ['Agriculture', 'Automotive', 'Beverages', 'Chemicals', 'Cold chain', 'Construction', 'E-commerce', 'Electronics', 'Events', 'FMCG', 'Manufacturing', 'Mining', 'Pharmaceutical', 'Retail'] },
      { k: 'city', label: 'City', value: 'Johannesburg' },
      { k: 'svc', label: 'Main service', type: 'select', value: 'wh', options: S.svcOptions() },
      { k: 'contact', label: 'Contact person', required: true },
      { k: 'phone', label: 'Phone', type: 'tel' },
      { k: 'email', label: 'Email', type: 'email', full: true },
    ],
    onSubmit: (v) => {
      const c = { id: S.nextId('C', D.customers), name: v.name, industry: v.industry, city: v.city || 'Johannesburg', primary: v.svc, svcs: [v.svc], status: 'Prospect', owner: D.repsFor(v.svc)[0].id, contacts: [{ name: v.contact, role: 'Main contact', phone: v.phone || '', email: v.email || '' }], branch: /cape|stellen|paarl/i.test(v.city) ? 'CPT' : 'JHB', since: null, rev: {}, monthly: D.MONTHS.map(() => 0), mtd: 0, ytd: 0, terms: '30 days', creditLimit: 0, outstanding: 0, overdueAmt: 0, overdueDays: 0, lastLoad: null, notes: '', tier: 'Standard', added: true };
      D.customers.push(c); D.CUST[c.id] = c; S.save(); BW.app.refresh();
      U.toast(`${v.name} added as a prospect`, { label: 'Open', fn: () => S.openCust(c.id) });
    },
  });

  S.exportPipeline = () => {
    const rows = [['Deal', 'Title', 'Customer', 'Service', 'Owner', 'Stage', 'Value (ZAR)', 'Expected close', 'Next step']];
    D.deals.filter(S.isOpen).forEach((d) => rows.push([d.id, d.title, S.custName(d.cust), D.SVC[d.svc].name, D.REP[d.owner].name, D.STAGE[d.stage].name, d.value, new Date(d.close).toISOString().slice(0, 10), d.next]));
    U.downloadCsv('bridgewater-pipeline.csv', rows);
    U.toast(`Exported ${rows.length - 1} open deals`);
  };

  /* ---------- alerts for the bell ---------- */
  S.alerts = () => {
    const out = [];
    D.trips.filter((t) => t.status === 'delayed').forEach((t) => out.push({ lvl: 'bad', icon: 'clock', text: `${t.id} to ${D.ROUTES[t.route].to} is running ${fmt.dur(t.delayMin)} late`, href: '#/fleet/' + t.id }));
    D.customers.filter((c) => c.overdueAmt).sort((a, b) => b.overdueAmt - a.overdueAmt).slice(0, 3).forEach((c) => out.push({ lvl: 'warn', icon: 'banknote', text: `${c.name} owes ${fmt.money(c.overdueAmt)}, ${c.overdueDays} days overdue`, act: 'cust', id: c.id }));
    D.drivers.filter((d) => d.prdp - D.TODAY < 45 * D.DAY).forEach((d) => out.push({ lvl: 'warn', icon: 'id-card', text: `${d.name}'s PrDP expires ${fmt.rel(d.prdp)}`, href: '#/fleet' }));
    const un = D.leads.filter((l) => l.status === 'New' && !l.rep).length;
    if (un) out.push({ lvl: 'info', icon: 'inbox', text: `${un} new enquir${un === 1 ? 'y' : 'ies'} waiting for a rep`, href: '#/marketing' });
    D.quotes.filter((q) => q.views >= 4 && ['Viewed', 'Revised'].includes(q.status)).slice(0, 2).forEach((q) => out.push({ lvl: 'info', icon: 'eye', text: `${S.custName(q.cust)} opened quote ${q.no} ${q.views} times`, act: 'deal', id: q.deal }));
    return out;
  };
})();
