/* Customers: account cards or table, filters, drawer per account. */
(function () {
  'use strict';
  const BW = window.BW, D = BW.data, U = BW.ui, S = BW.S;
  const { esc, fmt, ic, av, chip, sw } = U;
  let seg = 'all', ind = 'all', svcF = 'all', q = '', view = 'cards';
  const SEGS = [['all', 'All'], ['key', 'Key accounts'], ['active', 'Active'], ['prospect', 'Prospects'], ['risk', 'At risk']];
  const segF = { all: () => true, key: (c) => c.tier === 'Key account' && c.status !== 'Prospect', active: (c) => c.status === 'Active', prospect: (c) => c.status === 'Prospect', risk: (c) => c.status === 'At risk' };

  const list = () => D.customers.filter((c) => segF[seg](c) && (ind === 'all' || c.industry === ind) && (svcF === 'all' || c.svcs.includes(svcF)) && (!q || `${c.name} ${c.city} ${c.industry} ${c.contacts.map((p) => p.name).join(' ')}`.toLowerCase().includes(q)))
    .sort((a, b) => b.ytd - a.ytd || a.name.localeCompare(b.name));

  function listHtml() {
    const cs = list();
    if (!cs.length) return '<div class="panel empty">No customers match. Try clearing a filter.</div>';
    if (view === 'table') {
      return `<div class="panel" style="padding:8px"><div class="scrollx"><table class="tbl"><thead><tr><th>Customer</th><th>Industry</th><th>Services</th><th>Account manager</th><th class="r">Revenue YTD</th><th class="r">Overdue</th><th>Last load</th><th>Status</th></tr></thead><tbody>
      ${cs.map((c) => `<tr data-act="cust" data-id="${c.id}"><td><span class="row">${av(c.name, 30)}<span><span class="nm">${esc(c.name)}</span><div class="dim small">${esc(c.city)}</div></span></span></td><td class="muted">${esc(c.industry)}</td><td><span class="row" style="gap:5px">${c.svcs.map((s) => `<span title="${esc(D.SVC[s].name)}">${sw(s)}</span>`).join('')}</span></td><td class="muted">${esc(D.REP[c.owner].name)}</td><td class="r"><b>${c.ytd ? fmt.k(c.ytd) : '-'}</b></td><td class="r ${c.overdueAmt ? 'bad' : 'dim'}">${c.overdueAmt ? fmt.k(c.overdueAmt) : '-'}</td><td class="small muted">${c.lastLoad ? fmt.rel(c.lastLoad) : 'Never'}</td><td>${chip(c.status, U.CUST_TONE[c.status])}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    }
    return `<div class="cgrid">${cs.map((c, i) => {
      const od = D.deals.filter((d) => d.cust === c.id && S.isOpen(d));
      return `<button class="ccard" data-act="cust" data-id="${c.id}" style="--i:${Math.min(i, 16)}">
        <div class="row" style="gap:12px;align-items:flex-start">${av(c.name, 40)}<div style="flex:1;min-width:0"><b class="clip" style="font-size:15px;font-family:var(--display)">${esc(c.name)}</b><span class="dim small clip">${esc(c.industry)} · ${esc(c.city)}</span></div>${chip(c.status, U.CUST_TONE[c.status])}</div>
        <div class="svcs">${c.svcs.map((s) => `<span class="svcpill">${sw(s)}${esc(D.SVC[s].short)}</span>`).join('')}${c.tier === 'Key account' && c.status !== 'Prospect' ? `<span class="svcpill">${ic('star', 12)}Key account</span>` : ''}</div>
        <div class="box"><div><span>Revenue YTD</span><b>${c.ytd ? fmt.k(c.ytd) : 'None yet'}</b></div><div><span>Open deals</span><b>${od.length ? `${od.length}, ${fmt.k(S.sum(od))}` : 'None'}</b></div><div><span>Last load</span><b>${c.lastLoad ? fmt.rel(c.lastLoad) : 'Never'}</b></div><div><span>Overdue</span><b class="${c.overdueAmt ? 'bad' : ''}">${c.overdueAmt ? fmt.k(c.overdueAmt) : 'Nothing'}</b></div></div>
        <div class="row small muted">${av(D.REP[c.owner].name, 22)}${esc(D.REP[c.owner].name)}${c.monthly[11] ? `<span style="margin-left:auto">${U.spark(c.monthly, { w: 72, h: 22 })}</span>` : ''}</div>
      </button>`;
    }).join('')}</div>`;
  }

  function render() {
    const act = D.customers.filter((c) => c.status !== 'Prospect');
    const ytd = act.reduce((s, c) => s + c.ytd, 0);
    const key = act.filter((c) => c.tier === 'Key account');
    const keyShare = key.reduce((s, c) => s + c.ytd, 0) / (ytd || 1) * 100;
    const od = D.customers.filter((c) => c.overdueAmt);
    const industries = [...new Set(D.customers.map((c) => c.industry))].sort();
    return `
    <section class="phead">
      <h1 class="ptitle"><span class="ln"><span>Customers</span></span><span class="ln"><span>and prospects</span></span></h1>
      <div class="kpis">
        <div class="kpi"><span class="ic">${ic('building-2', 19)}</span><div><div class="n">${act.length}</div><div class="l">Billing accounts</div></div></div>
        <div class="kpi"><span class="ic">${ic('banknote', 19)}</span><div><div class="n">${fmt.k(ytd)}</div><div class="l">Revenue this year</div></div></div>
        <div class="kpi"><span class="ic">${ic('star', 19)}</span><div><div class="n">${Math.round(keyShare)}%</div><div class="l">From ${key.length} key accounts</div></div></div>
        <div class="kpi"><span class="ic">${ic('sparkles', 19)}</span><div><div class="n">${D.customers.length - act.length}</div><div class="l">Prospects in play</div></div></div>
        <div class="kpi"><span class="ic">${ic('triangle-alert', 19)}</span><div><div class="n">${fmt.k(od.reduce((s, c) => s + c.overdueAmt, 0))}</div><div class="l">Overdue, ${od.length} accounts</div></div></div>
      </div>
    </section>
    <div class="toolbar">
      <label class="field wide" style="width:260px">${ic('search', 16)}<input id="custQ" type="search" placeholder="Search name, city, contact" value="${esc(q)}" aria-label="Search customers"></label>
      <div class="row" style="flex-wrap:wrap;gap:8px" role="group" aria-label="Segment">${SEGS.map(([k, l]) => `<button class="tag" data-act="cust-seg" data-s="${k}" aria-pressed="${seg === k}">${l} <span class="ct">${D.customers.filter(segF[k]).length}</span></button>`).join('')}</div>
      <select class="tag" id="custInd" aria-label="Industry"><option value="all">All industries</option>${industries.map((x) => `<option ${ind === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      <select class="tag" id="custSvc" aria-label="Service"><option value="all">All services</option>${D.SERVICES.map((s) => `<option value="${s.id}" ${svcF === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <span class="grow"></span>
      <div class="seg" role="group" aria-label="Layout"><button data-act="cust-view" data-v="cards" aria-pressed="${view === 'cards'}">${ic('layout-grid', 14)}</button><button data-act="cust-view" data-v="table" aria-pressed="${view === 'table'}">${ic('list', 14)}</button></div>
      <button class="btn sm acc" data-act="add-cust">${ic('plus', 15)}Add customer</button>
    </div>
    <div id="custList">${listHtml()}</div>`;
  }

  const redraw = () => { const el = U.$('#custList'); if (el) { el.innerHTML = listHtml(); U.icons(); } };
  function mount() {
    let t;
    const qi = U.$('#custQ');
    qi.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { q = qi.value.trim().toLowerCase(); redraw(); }, 120); });
    U.$('#custInd').addEventListener('change', (e) => { ind = e.target.value; redraw(); });
    U.$('#custSvc').addEventListener('change', (e) => { svcF = e.target.value; redraw(); });
  }

  BW.act['cust-seg'] = (ds) => { seg = ds.s; U.$$('[data-act="cust-seg"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === seg)); redraw(); };
  BW.act['cust-view'] = (ds) => { view = ds.v; U.$$('[data-act="cust-view"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === view)); redraw(); };

  BW.views.customers = { title: 'Customers', render, mount };
})();
