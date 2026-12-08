/* Sales desk: one dashboard per service, team or single-rep view. */
(function () {
  'use strict';
  const BW = window.BW, D = BW.data, U = BW.ui, S = BW.S;
  const { esc, fmt, ic, av, chip, sw, meter, stageChip } = U;
  let stageFilter = 'all';
  let cur = null;

  function scope(params) {
    let [svcId, repId] = params;
    if (!svcId || !D.SVC[svcId]) svcId = S.meRep() ? S.meRep().svc : 'wh';
    const rep = repId && D.REP[repId] && D.REP[repId].svc === svcId ? D.REP[repId] : null;
    const reps = D.repsFor(svcId);
    const f = rep ? (d) => d.owner === rep.id : (d) => d.svc === svcId;
    const quota = rep ? rep.quota : reps.reduce((a, r) => a + r.quota, 0);
    const repIds = rep ? [rep.id] : reps.map((r) => r.id);
    return { svcId, s: D.SVC[svcId], rep, reps, f, quota, repIds };
  }

  function render(params) {
    const c = (cur = scope(params));
    const { svcId, s, rep, reps, f, quota, repIds } = c;
    const st = S.stats(f, quota);
    const pacePct = (D.DOM / D.DIM) * 100;
    const weekEnd = D.TODAY + 7 * D.DAY;
    const acts = D.activities.filter((a) => repIds.includes(a.rep) && a.when >= D.TODAY && a.when < weekEnd).sort((a, b) => a.when - b.when);
    const overdue = D.activities.filter((a) => repIds.includes(a.rep) && !a.done && a.when < D.TODAY);
    const doneN = acts.filter((a) => a.done).length;
    const open = st.open.filter((d) => stageFilter === 'all' || d.stage === stageFilter).sort((a, b) => a.close - b.close);
    const quotes = D.quotes.filter((q) => (rep ? q.owner === rep.id : q.svc === svcId)).sort((a, b) => b.sent - a.sent).slice(0, 8);
    const accounts = D.customers.filter((x) => x.rev[svcId]).sort((a, b) => b.rev[svcId][11] - a.rev[svcId][11]).slice(0, 6);
    const ops = D.OPS[svcId];

    // agenda grouped by day
    let lastDay = '';
    const agenda = [...overdue.map((a) => ({ ...a, late: true })), ...acts].slice(0, 14).map((a) => {
      const dayKey = a.late ? 'Overdue' : fmt.rel(a.when) === 'today' ? 'Today' : fmt.rel(a.when) === 'tomorrow' ? 'Tomorrow' : fmt.day(a.when);
      const head = dayKey !== lastDay ? `<div class="dayh ${a.late ? 'bad' : ''}">${dayKey}</div>` : '';
      lastDay = dayKey;
      return `${head}<div class="ag hov ${a.done ? 'done' : ''}"><button class="check" role="checkbox" aria-checked="${a.done}" aria-label="Mark done: ${esc(a.subject)}" data-act="toggle-act" data-id="${a.id}">${ic('check', 13)}</button><span class="t">${fmt.time(a.when)}</span><span class="grow" role="button" tabindex="0" data-act="cust" data-id="${a.cust}" style="cursor:pointer"><span class="clip">${esc(a.subject)}</span><span class="dim small clip">${esc(S.custName(a.cust))}${!rep ? ' · ' + esc(S.first(D.REP[a.rep].name)) : ''}</span></span><span class="ico" style="width:30px;height:30px">${ic(D.ATYPES[a.type], 14)}</span></div>`;
    }).join('');

    const qAction = (q) => {
      if (q.status === 'Draft') return `<button class="btn xs" data-act="q-do" data-no="${q.no}">${ic('send', 12)}Send</button>`;
      if (q.status === 'Expired') return `<button class="btn xs" data-act="q-do" data-no="${q.no}">${ic('rotate-ccw', 12)}Re-issue</button>`;
      if (['Sent', 'Viewed', 'Revised'].includes(q.status)) return `<button class="btn xs" data-act="q-do" data-no="${q.no}">${ic('phone', 12)}Follow up</button>`;
      return '';
    };

    return `
    <section class="phead">
      <h1 class="ptitle"><span class="ln"><span>${esc(s.short)}</span></span><span class="ln"><span>${rep ? esc(S.first(rep.name)) + '’s desk' : 'sales desk'}</span></span></h1>
      <div class="kpis">
        <div class="kpi"><span class="ic">${ic('trophy', 19)}</span><div><div class="n">${fmt.k(st.wonMTD)} ${chip(Math.round(st.att) + '% of quota', st.att >= pacePct ? 'green' : 'orange')}</div><div class="l">Won in ${D.THIS_MONTH}</div></div></div>
        <div class="kpi"><span class="ic">${ic('kanban', 19)}</span><div><div class="n">${fmt.k(st.pipe)}</div><div class="l">Open pipeline, ${st.open.length} deals</div></div></div>
        <div class="kpi"><span class="ic">${ic('target', 19)}</span><div><div class="n">${fmt.k(st.weighted)}</div><div class="l">Weighted forecast</div></div></div>
        <div class="kpi"><span class="ic">${ic('percent', 19)}</span><div><div class="n">${Math.round(st.winRate)}%</div><div class="l">Win rate, 6 months</div></div></div>
        <div class="kpi"><span class="ic">${ic('calendar-check', 19)}</span><div><div class="n">${doneN} of ${acts.length}</div><div class="l">Calls and visits this week</div></div></div>
      </div>
    </section>

    <nav class="seq" aria-label="Services">${D.SERVICES.map((x, i) => { const p = S.sum(D.deals.filter((d) => d.svc === x.id && S.isOpen(d))); return `<a href="#/sales/${x.id}" style="--i:${i}" ${x.id === svcId ? 'aria-current="page"' : ''}><span class="si">${ic(x.icon, 17)}${sw(x.id)}</span><span><b>${esc(x.short)}</b><small>${fmt.k(p)} open</small></span></a>`; }).join('')}</nav>

    <div class="svc-hero">
      <p>${esc(s.blurb)}</p>
      <div class="reps" role="group" aria-label="View as">
        <a class="tag" href="#/sales/${svcId}" aria-pressed="${!rep}">${ic('users', 14)}Whole team</a>
        ${reps.map((r) => `<a class="tag who" href="#/sales/${svcId}/${r.id}" aria-pressed="${rep && rep.id === r.id ? 'true' : 'false'}">${av(r.name, 26)}${esc(r.name)}</a>`).join('')}
      </div>
      <div class="row"><button class="btn sm" data-act="new-deal" data-svc="${svcId}" data-owner="${rep ? rep.id : reps[0].id}">${ic('plus', 15)}New deal</button><button class="btn sm acc" data-act="quote" data-svc="${svcId}">${ic('file-text', 15)}New quote</button></div>
    </div>

    <section class="sal">
      <div class="panel sal-quota" style="--i:0">
        <div class="phd"><h2>Quota</h2><span class="sub">${rep ? fmt.k(quota) + ' a month' : `team, ${fmt.k(quota)} a month`}</span></div>
        <div class="quota-top"><div class="ringwrap">${U.ring(st.att, { size: 76, stroke: 8, color: st.att >= 100 ? 'var(--good-dot)' : 'var(--acc)' })}<span class="rv">${Math.round(st.att)}%</span></div><div><div class="big">${fmt.k(st.wonMTD)}</div><div class="muted small">${st.att >= 100 ? 'Quota smashed this month' : `${fmt.k(Math.max(0, quota - st.wonMTD))} to go, ${st.wonN} deal${st.wonN === 1 ? '' : 's'} won so far`}</div></div></div>
        <div id="quotaChart"></div>
        <div class="legend mt-s"><span class="it"><span class="key" style="background:var(--${s.c})"></span>Won</span><span class="it"><span class="key" style="background:var(--chart-strong)"></span>Quota</span></div>
        ${rep ? '' : `<div class="mt">${reps.map((r) => { const x = S.stats((d) => d.owner === r.id, r.quota); return `<a class="rowlink" href="#/sales/${svcId}/${r.id}">${av(r.name, 30)}<span class="grow"><b class="clip">${esc(r.name)}</b><span class="row" style="margin-top:4px">${meter(x.att, x.att >= 100 ? 'ok' : '')}</span></span><span class="r"><b>${Math.round(x.att)}%</b><div class="dim small">${fmt.k(x.wonMTD)}</div></span></a>`; }).join('')}</div>`}
      </div>

      <div class="panel sal-ops" style="--i:1">
        <div class="phd"><h2>${esc(s.short)} operations</h2><span class="sub">what you are selling right now</span><span class="svcpill">${ic(s.icon, 13)}Live from ops</span></div>
        <div class="statgrid">${ops.metrics.map(([l, v, sub]) => `<div class="stat"><div class="l">${esc(l)}</div><div class="v">${esc(v)}</div><div class="s">${esc(sub)}</div></div>`).join('')}</div>
        <div class="phd mt"><h2 style="font-size:13.5px">${esc(ops.listTitle)}</h2></div>
        ${U.hbars(ops.list.map((r) => ({ ...r, color: svcId === 'wh' ? (r.value / r.max >= 0.9 ? 'var(--bad-dot)' : r.value / r.max >= 0.8 ? 'var(--warn-dot)' : `var(--${s.c})`) : `var(--${s.c})` })))}
      </div>

      <div class="panel sal-deals" style="--i:2">
        <div class="phd"><h2>Open deals</h2><span class="sub">${open.length} shown</span>
          <div class="seg" role="group" aria-label="Filter by stage">${['all', ...S.OPEN].map((x) => `<button data-act="sal-stage" data-s="${x}" aria-pressed="${stageFilter === x}">${x === 'all' ? 'All' : D.STAGE[x].name}</button>`).join('')}</div></div>
        <div class="scrollx"><table class="tbl"><thead><tr><th>Deal</th><th>Stage</th><th class="r">Value</th><th>Close</th>${rep ? '' : '<th>Owner</th>'}</tr></thead><tbody>
          ${open.length ? open.map((d) => `<tr data-act="deal" data-id="${d.id}"><td><div class="nm clip" style="max-width:320px">${esc(d.title)}${d.urgent ? ' ' + chip('Urgent', 'red') : ''}</div><div class="dim small clip" style="max-width:320px">${esc(S.custName(d.cust))} · ${esc(d.next)}</div></td><td>${stageChip(d.stage)}</td><td class="r"><b>${fmt.k(d.value)}</b></td><td class="small ${d.close < Date.now() ? 'bad' : 'muted'}" style="white-space:nowrap">${fmt.date(d.close)}</td>${rep ? '' : `<td>${av(D.REP[d.owner].name, 26)}</td>`}</tr>`).join('') : `<tr><td colspan="5" class="empty">No deals in this stage.</td></tr>`}
        </tbody></table></div>
      </div>

      <div class="panel sal-agenda" style="--i:3">
        <div class="phd"><h2>This week</h2><span class="sub">${overdue.length ? `<span class="bad">${overdue.length} overdue</span>` : 'all caught up'}</span><button class="btn xs" data-act="log-call">${ic('phone', 13)}Log call</button><button class="btn xs" data-act="visit">${ic('calendar-plus', 13)}Visit</button></div>
        <div class="agenda">${agenda || '<div class="empty">Nothing booked this week.</div>'}</div>
      </div>

      <div class="panel sal-quotes" style="--i:4">
        <div class="phd"><h2>Quotes</h2><span class="sub">latest ${quotes.length}</span><button class="btn xs" data-act="quote" data-svc="${svcId}">${ic('plus', 13)}New quote</button></div>
        <div class="scrollx"><table class="tbl"><thead><tr><th>Quote</th><th>Customer</th><th class="r">Amount</th><th>Sent</th><th>Status</th><th></th></tr></thead><tbody>
          ${quotes.map((q) => `<tr><td class="mono" style="white-space:nowrap" data-act="deal" data-id="${q.deal}">${esc(q.no)}</td><td data-act="deal" data-id="${q.deal}" style="cursor:pointer"><span class="clip" style="max-width:220px">${esc(S.custName(q.cust))}</span></td><td class="r">${fmt.k(q.amount)}</td><td class="small muted" style="white-space:nowrap">${fmt.rel(q.sent)}</td><td>${chip(q.status + (q.views ? ` ${q.views}x` : ''), U.QUOTE_TONE[q.status])}</td><td class="r">${qAction(q)}</td></tr>`).join('')}
        </tbody></table></div>
      </div>

      <div class="panel sal-acc" style="--i:5">
        <div class="phd"><h2>Top ${esc(s.short.toLowerCase())} accounts</h2><span class="sub">by ${D.MONTH_LABELS[11]} revenue</span></div>
        ${accounts.length ? accounts.map((x) => `<button class="rowlink" data-act="cust" data-id="${x.id}">${av(x.name, 34)}<span class="grow"><b class="clip">${esc(x.name)}</b><span class="dim small clip">${esc(x.industry)} · ${esc(D.REP[x.owner].name)}</span></span>${U.spark(x.rev[svcId], { w: 80, h: 28, color: `var(--${s.c})` })}<span class="r" style="min-width:64px"><b>${fmt.k(x.rev[svcId][11])}</b><div class="dim small">a month</div></span></button>`).join('') : '<div class="empty">No billing accounts yet. Every deal here is new business.</div>'}
      </div>
    </section>`;
  }

  function mount() {
    const el = U.$('#quotaChart');
    if (!el || !cur) return;
    const offs = [-5, -4, -3, -2, -1, 0];
    const labels = offs.map((o) => D.MON[new Date(S.ms(o)).getMonth()]);
    U.bars(el, { labels, values: offs.map((o) => S.sum(S.wonIn(cur.f, o))), ref: offs.map(() => cur.quota), refName: 'Quota', name: 'Won', color: `var(--${cur.s.c})`, height: 180, hiLast: false, tipLabels: labels.map((l, i) => (i === 5 ? `${l}, month to date` : l)), aria: 'Won against quota, last 6 months' });
  }

  BW.act['sal-stage'] = (ds) => { stageFilter = ds.s; BW.app.refresh(); };
  BW.act['toggle-act'] = (ds) => {
    const a = D.activities.find((x) => x.id === ds.id);
    if (!a) return;
    a.done = !a.done; S.save(); BW.app.refresh();
    if (a.done) U.toast('Done. Nice.', { label: 'Undo', fn: () => { a.done = false; S.save(); BW.app.refresh(); } });
  };
  BW.act['q-do'] = (ds) => {
    const q = D.quotes.find((x) => x.no === ds.no);
    if (!q) return;
    const c = D.CUST[q.cust];
    if (q.status === 'Draft' || q.status === 'Expired') {
      q.status = 'Sent'; q.sent = Date.now(); q.valid = Date.now() + 30 * D.DAY; q.views = 0;
      U.toast(`${q.no} sent to ${c.contacts[0].name}`);
    } else {
      D.activities.push({ id: S.nextId('A', D.activities), rep: q.owner, type: 'call', deal: q.deal, cust: q.cust, when: Date.now() + 2 * 36e5, dur: 15, subject: `Follow up quote ${q.no} with ${S.first(c.contacts[0].name)}`, done: false });
      U.toast(`Follow-up call added to today's agenda`);
    }
    S.save(); BW.app.refresh();
  };

  BW.views.sales = { title: 'Sales', render, mount };
})();
