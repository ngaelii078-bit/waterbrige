/* Marketing: campaigns, funnel, lead sources and the enquiry inbox. */
(function () {
  'use strict';
  const BW = window.BW, D = BW.data, U = BW.ui, S = BW.S;
  const { esc, fmt, ic, av, chip, sw, meter } = U;
  let cFilter = 'all', lStatus = 'all', lSvc = 'all', lq = '', shown = 25;
  const STATUSES = ['New', 'Contacted', 'Qualified', 'Converted', 'Disqualified'];
  const CAMP_TONE = { Live: 'green', Ended: 'ghost', Draft: 'blue', Paused: 'yellow' };

  const campLeads = (c) => D.leads.filter((l) => l.camp === c.id);
  const cstats = (c) => {
    const ls = campLeads(c);
    const qual = ls.filter((l) => l.status === 'Qualified' || l.status === 'Converted').length;
    const won = ls.filter((l) => l.status === 'Converted');
    return { n: ls.length, qual, won: won.length, wonVal: S.sum(won, 'est'), cpl: ls.length ? c.spend / ls.length : 0 };
  };
  const weekIdx = (ts) => Math.floor((D.TODAY + D.DAY - ts) / (7 * D.DAY));
  const weeks = (n, ls) => { const v = Array(n).fill(0); ls.forEach((l) => { const w = weekIdx(l.created); if (w >= 0 && w < n) v[n - 1 - w]++; }); return v; };
  const weekLabels = (n) => Array.from({ length: n }, (_, i) => fmt.date(D.TODAY + D.DAY - (n - i) * 7 * D.DAY));

  function inboxRows() {
    const ls = D.leads.filter((l) => (lStatus === 'all' || l.status === lStatus) && (lSvc === 'all' || l.svc === lSvc) && (!lq || `${l.company} ${l.contact} ${l.msg}`.toLowerCase().includes(lq)));
    const rows = ls.slice(0, shown).map((l) => {
      const camp = D.campaigns.find((c) => c.id === l.camp);
      const closed = l.status === 'Converted' || l.status === 'Disqualified';
      return `<tr data-act="lead" data-id="${l.id}">
        <td class="small muted" style="white-space:nowrap">${fmt.ago(l.created)}</td>
        <td><div class="nm clip" style="max-width:220px">${esc(l.company)}</div><div class="dim small">${esc(l.contact)}</div></td>
        <td><span class="row" style="white-space:nowrap">${sw(l.svc)}${esc(D.SVC[l.svc].short)}</span></td>
        <td><div class="small" style="white-space:nowrap">${esc(l.channel)}</div><div class="dim small clip" style="max-width:180px">${camp ? esc(camp.name) : 'Organic'}</div></td>
        <td><span class="msg clip">${esc(l.msg)}</span></td>
        <td><select class="inp lead-assign" data-act="noop" data-id="${l.id}" aria-label="Assign ${esc(l.company)}" ${closed ? 'disabled' : ''}><option value="">Unassigned</option>${D.repsFor(l.svc).map((r) => `<option value="${r.id}" ${l.rep === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></td>
        <td>${chip(l.status, U.LEAD_TONE[l.status])}</td>
        <td class="r">${closed ? '' : `<button class="btn xs" data-act="lead-convert" data-id="${l.id}">${ic('sparkles', 12)}Convert</button>`}</td>
      </tr>`;
    }).join('');
    return { rows, total: ls.length };
  }

  function render() {
    const now = Date.now();
    const l30 = D.leads.filter((l) => l.created > now - 30 * D.DAY);
    const p30 = D.leads.filter((l) => l.created <= now - 30 * D.DAY && l.created > now - 60 * D.DAY);
    const delta = p30.length ? ((l30.length - p30.length) / p30.length) * 100 : 0;
    const spend = D.campaigns.reduce((s, c) => s + (c.spend || 0), 0);
    const attributed = D.leads.filter((l) => l.camp).length;
    const mature = D.leads.filter((l) => l.created < now - 7 * D.DAY);
    const conv = mature.length ? (mature.filter((l) => l.status === 'Converted').length / mature.length) * 100 : 0;
    const pipe = S.sum(D.leads.filter((l) => l.status === 'Qualified' || l.status === 'Converted'), 'est');
    const replies = D.leads.filter((l) => l.status !== 'New').map((l) => l.firstReply).sort((a, b) => a - b);
    const median = replies.length ? replies[Math.floor(replies.length / 2)] : 0;
    const camps = D.campaigns.filter((c) => cFilter === 'all' || c.status === cFilter);
    if (!S.state.camp || !D.campaigns.find((c) => c.id === S.state.camp)) S.state.camp = D.campaigns[0].id;
    const sel = D.campaigns.find((c) => c.id === S.state.camp);
    const ss = cstats(sel);
    const selLeads = campLeads(sel).slice(0, 5);
    const funnel = [['Reach', sel.reach], ['Clicks', sel.clicks], ['Leads', ss.n], ['Qualified', ss.qual], ['Won', ss.won]];
    const l90 = D.leads.filter((l) => l.created > now - 90 * D.DAY);
    const byChan = D.CHANNELS.map((ch) => ({ ch, n: l90.filter((l) => l.channel === ch).length })).sort((a, b) => b.n - a.n);
    const bySvc = D.SERVICES.map((s) => ({ s, n: l90.filter((l) => l.svc === s.id).length })).sort((a, b) => b.n - a.n);
    const ib = inboxRows();
    const newN = D.leads.filter((l) => l.status === 'New').length;

    return `
    <section class="phead">
      <h1 class="ptitle"><span class="ln"><span>Marketing</span></span><span class="ln"><span>and enquiries</span></span></h1>
      <div class="kpis">
        <div class="kpi"><span class="ic">${ic('inbox', 19)}</span><div><div class="n">${l30.length} ${chip((delta >= 0 ? '+' : '') + Math.round(delta) + '%', delta >= 0 ? 'green' : 'orange')}</div><div class="l">Leads, last 30 days</div></div></div>
        <div class="kpi"><span class="ic">${ic('wallet', 19)}</span><div><div class="n">${fmt.money(attributed ? spend / attributed : 0)}</div><div class="l">Cost per lead</div></div></div>
        <div class="kpi"><span class="ic">${ic('percent', 19)}</span><div><div class="n">${conv.toFixed(1)}%</div><div class="l">Lead to deal</div></div></div>
        <div class="kpi"><span class="ic">${ic('trending-up', 19)}</span><div><div class="n">${fmt.k(pipe)}</div><div class="l">Pipeline from leads</div></div></div>
        <div class="kpi"><span class="ic">${ic('timer', 19)}</span><div><div class="n">${fmt.dur(median)}</div><div class="l">Median first reply</div></div></div>
      </div>
    </section>

    <section class="outr">
      <div class="panel" style="--i:0">
        <div class="phd"><h2>Campaigns</h2><button class="btn xs acc" data-act="new-campaign">${ic('plus', 13)}New</button></div>
        <div class="seg" role="group" aria-label="Campaign status" style="margin-bottom:12px">${['all', 'Live', 'Ended', 'Draft'].map((x) => `<button data-act="camp-filter" data-f="${x}" aria-pressed="${cFilter === x}">${x === 'all' ? 'All' : x}</button>`).join('')}</div>
        <div class="camps">${camps.map((c) => { const st = cstats(c); return `<button class="camp" data-act="camp" data-id="${c.id}" aria-pressed="${c.id === sel.id}">
          <span class="between"><b class="clip">${esc(c.name)}</b>${chip(c.status, CAMP_TONE[c.status] || 'ghost')}</span>
          <span class="row small muted">${sw(c.svc)}${esc(D.SVC[c.svc].short)} · ${esc(c.channel)}</span>
          <span class="row">${meter(c.budget ? (c.spend / c.budget) * 100 : 0)}<span class="small tnum muted" style="white-space:nowrap">${fmt.k(c.spend)} of ${fmt.k(c.budget)}</span></span>
          <span class="small muted"><b>${st.n}</b> leads · <b>${st.n ? fmt.money(st.cpl) : '-'}</b> per lead · <b>${st.won}</b> won</span>
        </button>`; }).join('') || '<div class="empty">No campaigns here.</div>'}</div>
      </div>

      <div class="stack">
        <div class="panel" style="--i:1">
          <div class="phd"><h2>${esc(sel.name)}</h2>${chip(sel.status, CAMP_TONE[sel.status] || 'ghost')}<span class="svcpill">${sw(sel.svc)}${esc(D.SVC[sel.svc].short)}</span><span class="svcpill">${esc(sel.channel)}</span>
            ${sel.status === 'Live' || sel.status === 'Paused' || sel.status === 'Draft' ? `<button class="btn xs" data-act="camp-toggle" data-id="${sel.id}">${ic(sel.status === 'Live' ? 'pause' : 'play', 13)}${sel.status === 'Live' ? 'Pause' : 'Go live'}</button>` : ''}</div>
          <div class="muted small" style="margin:-4px 0 12px">Started ${fmt.date(sel.start)} · ${sel.status === 'Draft' ? 'not live yet' : `${Math.round((sel.spend / (sel.budget || 1)) * 100)}% of budget used`}</div>
          <div class="statgrid">
            <div class="stat"><div class="l">Budget</div><div class="v">${fmt.k(sel.budget)}</div><div class="s">${fmt.k(sel.spend)} spent</div></div>
            <div class="stat"><div class="l">Cost per lead</div><div class="v">${ss.n ? fmt.money(ss.cpl) : '-'}</div><div class="s">${ss.n} leads</div></div>
            <div class="stat"><div class="l">Won from it</div><div class="v">${fmt.k(ss.wonVal)}</div><div class="s">${ss.won} deals</div></div>
            <div class="stat"><div class="l">Return on spend</div><div class="v">${sel.spend ? (ss.wonVal / sel.spend).toFixed(1) + 'x' : '-'}</div><div class="s">won value over spend</div></div>
          </div>
          <div class="funnel mt">${funnel.map(([l, v], i) => { const prev = i ? funnel[i - 1][1] : v; const pc = prev ? (v / prev) * 100 : 0; return `<div><b>${fmt.num(v)}</b><span>${l}</span><em>${i ? `${pc < 1 && pc > 0 ? pc.toFixed(1) : Math.round(pc)}% of ${funnel[i - 1][0].toLowerCase()}` : 'people reached'}</em><div class="bar" style="width:${i ? Math.max(6, Math.min(100, pc)) : 100}%"></div></div>`; }).join('')}</div>
          <div class="fl-detail" style="margin-top:14px">
            <div><div class="phd"><h2 style="font-size:13.5px">Leads per week</h2></div><div id="campChart"></div></div>
            <div><div class="phd"><h2 style="font-size:13.5px">Latest leads from it</h2></div>${selLeads.length ? selLeads.map((l) => `<button class="rowlink" data-act="lead" data-id="${l.id}">${av(l.company, 30)}<span class="grow"><b class="clip">${esc(l.company)}</b><span class="dim small">${fmt.ago(l.created)}</span></span>${chip(l.status, U.LEAD_TONE[l.status])}</button>`).join('') : '<div class="empty">No leads yet.</div>'}</div>
          </div>
        </div>
        <div class="out2">
          <div class="panel" style="--i:2"><div class="phd"><h2>Leads by channel</h2><span class="sub">90 days</span></div>${U.hbars(byChan.map((x) => ({ label: x.ch, value: x.n, max: byChan[0].n, text: String(x.n), color: 'var(--acc)' })))}</div>
          <div class="panel" style="--i:3"><div class="phd"><h2>Leads by service</h2><span class="sub">90 days</span></div>${U.hbars(bySvc.map((x) => ({ label: x.s.short, sw: sw(x.s.id), value: x.n, max: bySvc[0].n, text: String(x.n), color: `var(--${x.s.c})` })))}</div>
        </div>
        <div class="panel" style="--i:4"><div class="phd"><h2>Leads per week</h2><span class="sub">all channels, last 12 weeks</span></div><div id="weekChart"></div></div>
      </div>
    </section>

    <section class="panel mt" style="--i:5">
      <div class="phd"><h2>Enquiry inbox</h2><span class="sub">${newN} new, assign each one to a rep</span><button class="btn xs acc" data-act="new-lead">${ic('plus', 13)}New enquiry</button></div>
      <div class="toolbar">
        <label class="field" style="width:240px">${ic('search', 16)}<input id="leadQ" type="search" placeholder="Search enquiries" value="${esc(lq)}" aria-label="Search enquiries"></label>
        <div class="row" style="flex-wrap:wrap;gap:8px" role="group" aria-label="Lead status"><button class="tag" data-act="lead-status" data-s="all" aria-pressed="${lStatus === 'all'}">All <span class="ct">${D.leads.length}</span></button>${STATUSES.map((s) => `<button class="tag" data-act="lead-status" data-s="${s}" aria-pressed="${lStatus === s}">${s} <span class="ct">${D.leads.filter((l) => l.status === s).length}</span></button>`).join('')}</div>
        <select class="tag" id="leadSvc" aria-label="Service"><option value="all">All services</option>${D.SERVICES.map((s) => `<option value="${s.id}" ${lSvc === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      </div>
      <div class="scrollx"><table class="tbl" id="leadTbl"><thead><tr><th>Received</th><th>Company</th><th>Wants</th><th>Source</th><th>Message</th><th>Assigned to</th><th>Status</th><th></th></tr></thead><tbody>${ib.rows}</tbody></table></div>
      ${ib.total > shown ? `<div class="row mt" style="justify-content:center"><button class="btn sm" data-act="lead-more">Show more (${ib.total - shown} left)</button></div>` : ''}
    </section>`;
  }

  function mount() {
    const sel = D.campaigns.find((c) => c.id === S.state.camp);
    const ce = U.$('#campChart');
    if (ce && sel) U.bars(ce, { labels: weekLabels(8), values: weeks(8, campLeads(sel)), color: `var(--${D.SVC[sel.svc].c})`, name: 'Leads', int: true, fmt: (v) => String(Math.round(v)), tipFmt: (v) => String(v), height: 170, tipLabels: weekLabels(8).map((l) => `Week of ${l}`), aria: 'Leads per week for this campaign' });
    const we = U.$('#weekChart');
    if (we) U.bars(we, { labels: weekLabels(12), values: weeks(12, D.leads), color: 'var(--acc)', name: 'Leads', int: true, fmt: (v) => String(Math.round(v)), tipFmt: (v) => String(v), height: 200, hiLast: true, tipLabels: weekLabels(12).map((l) => `Week of ${l}`), aria: 'Leads per week' });
    let t;
    const qi = U.$('#leadQ');
    qi.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { lq = qi.value.trim().toLowerCase(); const r = inboxRows(); U.$('#leadTbl tbody').innerHTML = r.rows; U.icons(); }, 140); });
    U.$('#leadSvc').addEventListener('change', (e) => { lSvc = e.target.value; BW.app.refresh(); });
    U.$('#view').addEventListener('change', onAssign);
  }
  function onAssign(e) {
    const s = e.target.closest('.lead-assign');
    if (!s) return;
    const l = D.leads.find((x) => x.id === s.dataset.id);
    l.rep = s.value || null;
    if (l.rep && l.status === 'New') { l.status = 'Contacted'; l.firstReply = Math.max(1, Math.round((Date.now() - l.created) / 6e4)); }
    S.save();
    U.toast(l.rep ? `${l.company} assigned to ${D.REP[l.rep].name}. They have been notified.` : `${l.company} is unassigned`);
    BW.app.refresh();
  }
  function unmount() { const v = U.$('#view'); if (v) v.removeEventListener('change', onAssign); }

  BW.act['camp'] = (ds) => { S.state.camp = ds.id; BW.app.refresh(); };
  BW.act['camp-filter'] = (ds) => { cFilter = ds.f; BW.app.refresh(); };
  BW.act['camp-toggle'] = (ds) => { const c = D.campaigns.find((x) => x.id === ds.id); c.status = c.status === 'Live' ? 'Paused' : 'Live'; S.save(); BW.app.refresh(); U.toast(`${c.name} is ${c.status === 'Live' ? 'live' : 'paused'}`); };
  BW.act['lead-status'] = (ds) => { lStatus = ds.s; shown = 25; BW.app.refresh(); };
  BW.act['lead-more'] = () => { shown += 25; BW.app.refresh(); };
  BW.act['noop'] = () => {};

  BW.views.marketing = { title: 'Marketing', render, mount, unmount };
})();
