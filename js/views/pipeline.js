/* Pipeline: kanban board with drag and drop, won and lost wells. */
(function () {
  'use strict';
  const BW = window.BW, D = BW.data, U = BW.ui, S = BW.S;
  const { esc, fmt, ic, sw } = U;
  let fSvc = 'all', fRep = 'all', q = '';
  const DOT = { enquiry: '#6fa8dc', qualified: '#e0b354', quoted: '#e8865c', negotiation: '#9b87e0' };
  let cleanup = null;

  const list = () => D.deals.filter((d) => S.isOpen(d) && (fSvc === 'all' || d.svc === fSvc) && (fRep === 'all' || d.owner === fRep) && (!q || `${d.title} ${S.custName(d.cust)} ${D.REP[d.owner].name}`.toLowerCase().includes(q)));

  function boardHtml() {
    const deals = list();
    const scopeF = (d) => (fSvc === 'all' || d.svc === fSvc) && (fRep === 'all' || d.owner === fRep);
    const won = S.wonIn(scopeF, 0);
    const lost = D.deals.filter((d) => d.stage === 'lost' && d.close > Date.now() - 30 * D.DAY && scopeF(d));
    return `<div class="board">${S.OPEN.map((st) => {
      const ds = deals.filter((d) => d.stage === st).sort((a, b) => b.value - a.value);
      return `<section class="col" data-stage="${st}" aria-label="${D.STAGE[st].name}"><div class="colhd"><span class="d" style="background:${DOT[st]}"></span><span class="nm">${D.STAGE[st].name}</span><span class="ct">${ds.length}</span><span class="sm">${fmt.k(S.sum(ds))}</span></div>
        <div class="colbd">${ds.map((d, i) => S.dealCard(d, { dots: true, i: Math.min(i, 8) })).join('') || '<div class="empty">Drop a deal here</div>'}</div></section>`;
    }).join('')}</div>
    <div class="wells">
      <div class="wellbox won" data-stage="won"><span class="wic">${ic('trophy', 20)}</span><span class="nm">Won</span><span class="muted small">${won.length} in ${D.THIS_MONTH}, ${fmt.k(S.sum(won))}</span></div>
      <div class="wellbox lost" data-stage="lost"><span class="wic">${ic('x', 20)}</span><span class="nm">Lost</span><span class="muted small">${lost.length} in 30 days</span></div>
    </div>`;
  }

  function render() {
    const open = D.deals.filter(S.isOpen);
    const won = S.wonIn(() => true, 0);
    const cycle = D.deals.filter((d) => d.stage === 'won' && d.close > S.ms(-3));
    const days = cycle.length ? cycle.reduce((s, d) => s + (d.close - d.created) / D.DAY, 0) / cycle.length : 0;
    const st = S.stats(() => true, 0);
    return `
    <section class="phead">
      <h1 class="ptitle"><span class="ln"><span>Pipeline</span></span><span class="ln"><span>all services</span></span></h1>
      <div class="kpis">
        <div class="kpi"><span class="ic">${ic('kanban', 19)}</span><div><div class="n">${fmt.k(S.sum(open))}</div><div class="l">${open.length} open deals</div></div></div>
        <div class="kpi"><span class="ic">${ic('target', 19)}</span><div><div class="n">${fmt.k(S.weighted(open))}</div><div class="l">Weighted forecast</div></div></div>
        <div class="kpi"><span class="ic">${ic('trophy', 19)}</span><div><div class="n">${fmt.k(S.sum(won))}</div><div class="l">Won in ${D.THIS_MONTH}, ${won.length} deals</div></div></div>
        <div class="kpi"><span class="ic">${ic('timer', 19)}</span><div><div class="n">${Math.round(days)} days</div><div class="l">Average time to close</div></div></div>
        <div class="kpi"><span class="ic">${ic('percent', 19)}</span><div><div class="n">${Math.round(st.winRate)}%</div><div class="l">Win rate, 6 months</div></div></div>
      </div>
    </section>
    <div class="toolbar">
      <label class="field wide" style="width:260px">${ic('search', 16)}<input id="pipeQ" type="search" placeholder="Search deals, customers, reps" value="${esc(q)}" aria-label="Search deals"></label>
      <div class="row" style="flex-wrap:wrap;gap:8px" role="group" aria-label="Filter by service">
        <button class="tag" data-act="pipe-svc" data-s="all" aria-pressed="${fSvc === 'all'}">All services</button>
        ${D.SERVICES.map((s) => `<button class="tag" data-act="pipe-svc" data-s="${s.id}" aria-pressed="${fSvc === s.id}">${sw(s.id)}${esc(s.short)}</button>`).join('')}
      </div>
      <select class="tag" id="pipeRep" aria-label="Filter by rep"><option value="all">All reps</option>${D.REPS.map((r) => `<option value="${r.id}" ${fRep === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>
      <span class="grow"></span>
      <button class="btn sm" data-act="export">${ic('download', 15)}Export</button>
      <button class="btn sm acc" data-act="new-deal">${ic('plus', 15)}New deal</button>
    </div>
    <p class="dim small" style="margin:-4px 0 12px">Drag a card to move it between stages, or drop it on Won or Lost. On a phone, press and hold a card first.</p>
    <div class="boardwrap" id="boardwrap">${boardHtml()}</div>`;
  }

  function redrawBoard() { const el = U.$('#boardwrap'); if (el) { el.innerHTML = boardHtml(); U.icons(); } }

  function mount() {
    const qi = U.$('#pipeQ');
    let t;
    qi.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { q = qi.value.trim().toLowerCase(); redrawBoard(); }, 120); });
    U.$('#pipeRep').addEventListener('change', (e) => { fRep = e.target.value; redrawBoard(); });
    cleanup = dragAndDrop(U.$('#boardwrap'));
  }
  function unmount() { if (cleanup) cleanup(); cleanup = null; }

  /* pointer-based drag with a floating ghost card */
  function dragAndDrop(root) {
    let st = null;
    const zoneAt = (x, y) => { const el = document.elementFromPoint(x, y); return el ? el.closest('[data-stage]') : null; };
    const begin = () => {
      st.dragging = true;
      const g = st.card.cloneNode(true);
      g.classList.add('dragghost'); g.style.width = st.w + 'px';
      g.style.transform = `translate(${st.x - st.offX}px, ${st.y - st.offY}px)`;
      document.body.appendChild(g); st.ghost = g;
      st.card.classList.add('lifted'); document.body.classList.add('dragging');
    };
    const end = () => {
      if (!st) return;
      clearTimeout(st.timer);
      if (st.ghost) st.ghost.remove();
      st.card.classList.remove('lifted');
      document.body.classList.remove('dragging');
      U.$$('.over').forEach((z) => z.classList.remove('over'));
      st = null;
    };
    const down = (e) => {
      if (e.button !== 0) return;
      const card = e.target.closest('.deal');
      if (!card || e.target.closest('.dots')) return;
      const r = card.getBoundingClientRect();
      st = { card, id: card.dataset.id, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, w: r.width, touch: e.pointerType === 'touch', ready: e.pointerType !== 'touch', dragging: false };
      if (st.touch) st.timer = setTimeout(() => { if (st) { st.ready = true; if (navigator.vibrate) navigator.vibrate(12); begin(); } }, 300);
    };
    const move = (e) => {
      if (!st) return;
      st.x = e.clientX; st.y = e.clientY;
      if (!st.dragging) {
        const dist = Math.hypot(st.x - st.sx, st.y - st.sy);
        if (st.touch && !st.ready && dist > 8) { end(); return; }
        if (!st.touch && dist > 5) begin(); else return;
      }
      st.ghost.style.transform = `translate(${st.x - st.offX}px, ${st.y - st.offY}px)`;
      const z = zoneAt(st.x, st.y);
      if (z !== st.over) { if (st.over) st.over.classList.remove('over'); if (z) z.classList.add('over'); st.over = z; }
    };
    const up = () => {
      if (!st) return;
      const { dragging, over, id } = st;
      end();
      if (dragging) {
        BW.dragEnd = Date.now();
        if (over) S.moveDeal(id, over.dataset.stage);
      }
    };
    const tm = (e) => { if (st && (st.dragging || st.ready)) e.preventDefault(); };
    root.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('touchmove', tm, { passive: false });
    return () => { end(); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', end); window.removeEventListener('touchmove', tm); };
  }

  BW.act['pipe-svc'] = (ds) => { fSvc = ds.s; U.$$('[data-act="pipe-svc"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === fSvc)); redrawBoard(); };

  BW.views.pipeline = { title: 'Pipeline', render, mount, unmount };
})();
