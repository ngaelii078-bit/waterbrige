/* Overview: the management dashboard. */
(function () {
  'use strict';
  const BW = window.BW, D = BW.data, U = BW.ui, S = BW.S;
  const { esc, fmt, ic, av, chip, sw, meter } = U;
  let mode = 'target';

  function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
  const workdaysLeft = () => { let n = 0; for (let d = D.DOM + 1; d <= D.DIM; d++) { const g = new Date(new Date(D.TODAY).setDate(d)).getDay(); if (g && g !== 6) n++; } return n; };

  function render() {
    const p = S.persona();
    const open = D.deals.filter(S.isOpen);
    const pace = D.revMTD / (D.monthTarget * (D.DOM / D.DIM));
    const moving = D.trips.filter((t) => ['transit', 'delayed', 'border'].includes(t.status));
    const ontime = D.drivers.reduce((s, d) => s + d.ontime, 0) / D.drivers.length;
    const last12 = D.revTotal.reduce((a, b) => a + b, 0);
    const growth = (D.revTotal.slice(-3).reduce((a, b) => a + b, 0) / D.revTotal.slice(0, 3).reduce((a, b) => a + b, 0) - 1) * 100;
    const avgMargin = D.margin.reduce((a, b) => a + b, 0) / D.margin.length;
    // biggest late-stage deal per service, so every service line shows up
    const late = open.filter((d) => d.stage === 'negotiation' || d.stage === 'quoted').sort((a, b) => b.value - a.value);
    const hot = D.SERVICES.map((s) => late.find((d) => d.svc === s.id)).filter(Boolean).sort((a, b) => b.value - a.value).slice(0, 6);
    const lastIdx = 11;
    const mix = D.SERVICES.map((s) => ({ s, v: D.revenue[s.id][lastIdx] })).sort((a, b) => b.v - a.v);
    const mixTotal = mix.reduce((a, b) => a + b.v, 0);
    const team = D.REPS.map((r) => ({ r, st: S.stats((d) => d.owner === r.id, r.quota) })).sort((a, b) => b.st.att - a.st.att);
    const forecast = D.revMTD / D.DOM * D.DIM;
    const pct = (D.revMTD / D.monthTarget) * 100;
    const acts = D.activities.filter((a) => a.done && a.when <= Date.now()).sort((a, b) => b.when - a.when).slice(0, 7);
    const alerts = S.alerts();
    const tripsShown = [...moving].sort((a, b) => (b.status === 'delayed') - (a.status === 'delayed') || (b.status === 'border') - (a.status === 'border')).slice(0, 4);
    const count = (st) => D.trips.filter((t) => t.status === st).length;

    return `
    <section class="phead">
      <h1 class="ptitle"><span class="ln"><span>${greeting()},</span></span><span class="ln"><span>${esc(S.first(p.name))}</span></span></h1>
      <div class="kpis">
        <div class="kpi"><span class="ic">${ic('banknote', 19)}</span><div><div class="n">${fmt.k(D.revMTD)} ${chip((pace >= 1 ? '+' : '') + Math.round((pace - 1) * 100) + '% vs pace', pace >= 1 ? 'green' : 'orange')}</div><div class="l">Revenue, ${D.THIS_MONTH} to date</div></div></div>
        <div class="kpi"><span class="ic">${ic('kanban', 19)}</span><div><div class="n">${fmt.k(S.sum(open))}</div><div class="l">Open pipeline, ${open.length} deals</div></div></div>
        <div class="kpi"><span class="ic">${ic('circle-check', 19)}</span><div><div class="n">${fmt.pct(ontime, 1)}</div><div class="l">Delivered on time</div></div></div>
        <div class="kpi"><span class="ic">${ic('truck', 19)}</span><div><div class="n">${moving.length} of ${D.vehicles.length}</div><div class="l">Trucks on the road</div></div></div>
        <div class="kpi"><span class="ic">${ic('warehouse', 19)}</span><div><div class="n">${D.occ}%</div><div class="l">Warehouse space used</div></div></div>
      </div>
    </section>

    <section class="ov">
      <div class="panel ov-rev" style="--i:0">
        <div class="phd"><h2>Revenue</h2><span class="sub">last 12 months</span><div class="seg" role="group" aria-label="Revenue view"><button data-act="ov-mode" data-m="target" aria-pressed="${mode === 'target'}">vs target</button><button data-act="ov-mode" data-m="branch" aria-pressed="${mode === 'branch'}">By branch</button></div></div>
        <div class="between" style="align-items:flex-end;margin-bottom:6px"><div><div class="big">${fmt.k(last12)}</div><div class="muted small">${growth >= 0 ? '+' : ''}${growth.toFixed(1)}% last quarter vs a year ago · gross margin ${avgMargin.toFixed(1)}%</div></div>
        <div class="legend" id="revLegend"></div></div>
        <div id="revChart"></div>
      </div>

      <div class="panel ov-hot" style="--i:1">
        <div class="phd"><h2>Hot deals</h2><span class="sub">biggest still open</span><a class="btn xs" href="#/pipeline">Pipeline ${ic('arrow-right', 13)}</a></div>
        <div class="hotgrid">${hot.map((d, i) => S.dealCard(d, { i })).join('')}</div>
      </div>

      <div class="panel ov-tgt tint" style="--i:2">
        <div class="phd"><h2>${D.THIS_MONTH} target</h2><span class="sub">${workdaysLeft()} working days left</span></div>
        <div class="row" style="gap:16px;margin-top:6px"><div class="ringwrap">${U.ring(pct, { size: 84, stroke: 8 })}<span class="rv">${Math.round(pct)}%</span></div>
        <div><div class="big">${fmt.k(D.revMTD)}</div><div class="muted small">of ${fmt.k(D.monthTarget)} target</div></div></div>
        <div class="kv mt"><div><span>Still to bill</span><b>${fmt.k(Math.max(0, D.monthTarget - D.revMTD))}</b></div><div><span>Month-end forecast</span><b class="${forecast >= D.monthTarget ? 'good' : 'warn'}">${fmt.k(forecast)}</b></div></div>
      </div>

      <div class="panel ov-mix" style="--i:3">
        <div class="phd"><h2>Revenue by service</h2><span class="sub">${D.MONTH_LABELS[lastIdx]}, ${fmt.k(mixTotal)}</span></div>
        <div class="segbar" role="img" aria-label="Revenue share by service">${mix.map((m) => `<span style="flex:${m.v};background:var(--${m.s.c})" title="${esc(m.s.name)} ${fmt.k(m.v)}"></span>`).join('')}</div>
        <div class="legend mt">${mix.map((m) => `<a class="it" href="#/sales/${m.s.id}">${sw(m.s.id)}${esc(m.s.short)} <b>${fmt.k(m.v)}</b><span class="dim">${Math.round((m.v / mixTotal) * 100)}%</span></a>`).join('')}</div>
      </div>

      <div class="panel ov-team" style="--i:4">
        <div class="phd"><h2>Sales team, ${D.THIS_MONTH}</h2><span class="sub">won against monthly quota</span><a class="btn xs" href="#/sales">Sales desk ${ic('arrow-right', 13)}</a></div>
        <div class="scrollx"><table class="tbl"><thead><tr><th>Rep</th><th>Service</th><th class="r">Won</th><th>Quota</th><th class="r">Pipeline</th><th class="r">Win rate</th></tr></thead><tbody>
        ${team.map(({ r, st }) => `<tr data-act="go" data-href="#/sales/${r.svc}/${r.id}"><td><span class="row">${av(r.name, 28)}<span class="nm">${esc(r.name)}</span></span></td><td><span class="row">${sw(r.svc)}<span class="muted">${esc(D.SVC[r.svc].short)}</span></span></td><td class="r">${fmt.k(st.wonMTD)}</td><td class="w-meter"><span class="row">${meter(st.att, st.att >= 100 ? 'ok' : '')}<span class="small tnum" style="width:38px;text-align:right">${Math.round(st.att)}%</span></span></td><td class="r">${fmt.k(st.pipe)}</td><td class="r">${Math.round(st.winRate)}%</td></tr>`).join('')}
        </tbody></table></div>
      </div>

      <div class="panel ov-due" style="--i:5">
        <div class="phd"><h2>Needs attention</h2><span class="sub">${alerts.length} items</span></div>
        <ul class="feed">${alerts.slice(0, 7).map((a) => `<li class="hov" role="button" tabindex="0" ${a.href ? `data-act="go" data-href="${a.href}"` : `data-act="${a.act}" data-id="${a.id}"`} style="cursor:pointer"><span class="ico ${a.lvl}">${ic(a.icon, 15)}</span><div class="tx">${esc(a.text)}</div></li>`).join('')}</ul>
      </div>

      <div class="panel ov-fleet" style="--i:6">
        <div class="phd"><h2>On the road now</h2><span class="live">Live</span></div>
        <div class="fleetmini"><div class="stat"><div class="v">${count('transit')}</div><div class="l">On route</div></div><div class="stat"><div class="v ${count('delayed') ? 'bad' : ''}">${count('delayed')}</div><div class="l">Delayed</div></div><div class="stat"><div class="v">${count('border')}</div><div class="l">At a border</div></div></div>
        ${tripsShown.map((t) => { const dr = D.drivers.find((x) => x.id === t.driver); const r = D.ROUTES[t.route]; return `<a class="rowlink" href="#/fleet/${t.id}">${av(dr.name, 32)}<span class="grow"><b class="clip">${esc(dr.name)}</b><span class="dim small clip">${esc(r.from.replace(' depot', ''))} to ${esc(r.to)} · ${esc(S.custName(t.cust))}</span></span>${U.tripChip(t.status)}</a>`; }).join('')}
        <a class="btn sm block mt-s" href="#/fleet">${ic('map', 15)}Open live map</a>
      </div>

      <div class="panel ov-wh" style="--i:7">
        <div class="phd"><h2>Warehouse space</h2><span class="sub">TAPA Level A, Kempton Park</span></div>
        ${U.hbars(D.zones.map((z) => { const pc = (z.used / z.cap) * 100; return { label: z.name, value: z.used, max: z.cap, text: Math.round(pc) + '%', color: pc >= 90 ? 'var(--bad-dot)' : pc >= 80 ? 'var(--warn-dot)' : 'var(--acc)' }; }))}
        <p class="dim small mt">Red is 90% or more, amber is 80% or more. Cage bays are nearly full, so it is worth offering the Cape Town site.</p>
      </div>

      <div class="panel ov-act" style="--i:8">
        <div class="phd"><h2>Latest activity</h2><span class="sub">across the team</span></div>
        <ul class="feed">${acts.map((a) => `<li class="hov" role="button" tabindex="0" data-act="cust" data-id="${a.cust}" style="cursor:pointer">${av(D.REP[a.rep].name, 30)}<div class="tx"><div class="clip">${esc(a.subject)}</div><div class="tm">${esc(S.first(D.REP[a.rep].name))} · ${fmt.ago(a.when)}</div></div></li>`).join('')}</ul>
      </div>
    </section>`;
  }

  function mount() {
    const el = U.$('#revChart'), lg = U.$('#revLegend');
    if (!el) return;
    if (mode === 'target') {
      U.area(el, { labels: D.MONTH_LABELS, series: [{ name: 'Revenue', values: D.revTotal, color: 'var(--acc)', fill: true }, { name: 'Target', values: D.revTarget, color: 'var(--chart-strong)', thin: true, faint: true }], height: 250, aria: 'Monthly revenue against target', tipExtra: (i) => `<div class="dim small" style="margin-top:4px">Margin ${D.margin[i]}%</div>` });
      lg.innerHTML = `<span class="it"><span class="key" style="background:var(--acc)"></span>Revenue</span><span class="it"><span class="key" style="background:var(--chart-strong)"></span>Target</span>`;
    } else {
      const jhb = D.MONTHS.map((_, i) => D.customers.filter((c) => c.branch === 'JHB').reduce((s, c) => s + (c.monthly[i] || 0), 0));
      const cpt = D.MONTHS.map((_, i) => D.customers.filter((c) => c.branch === 'CPT').reduce((s, c) => s + (c.monthly[i] || 0), 0));
      U.area(el, { labels: D.MONTH_LABELS, series: [{ name: 'Kempton Park', values: jhb, color: 'var(--s1)', fill: true }, { name: 'Cape Town', values: cpt, color: 'var(--s2)', fill: true }], height: 250, aria: 'Monthly revenue by branch' });
      lg.innerHTML = `<span class="it"><span class="key" style="background:var(--s1)"></span>Kempton Park</span><span class="it"><span class="key" style="background:var(--s2)"></span>Cape Town</span>`;
    }
  }

  BW.act['ov-mode'] = (ds) => { mode = ds.m; U.$$('[data-act="ov-mode"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === mode)); U.clearCharts(); mount(); };

  BW.views.overview = { title: 'Overview', render, mount };
})();
