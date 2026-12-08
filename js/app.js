/* Bridgewater Logistics CRM demo: router, shell, global actions, search palette. */
(function () {
  'use strict';
  const BW = window.BW, D = BW.data, U = BW.ui, S = BW.S;
  const { esc, fmt, ic, av } = U;
  let current = null;

  /* ---------- router ---------- */
  function parse() {
    const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    const name = BW.views[parts[0]] ? parts[0] : 'overview';
    return { name, params: parts.slice(1) };
  }
  function render(keep) {
    const r = parse(), v = BW.views[r.name];
    if (current && current.view.unmount) current.view.unmount();
    U.clearCharts(); U.closeMenus();
    const same = current && current.name === r.name;
    const y = window.scrollY;
    const main = U.$('#view');
    main.classList.toggle('no-anim', !!keep);
    main.innerHTML = v.render(r.params);
    U.icons();
    current = { ...r, view: v };
    if (v.mount) v.mount(r.params);
    document.title = `${v.title} · Bridgewater Logistics CRM`;
    nav(r.name);
    if (keep) window.scrollTo(0, y); else if (!same) window.scrollTo(0, 0);
  }
  BW.app = {
    render,
    refresh() { if (!current) return; if (current.view.refresh) current.view.refresh(); else render(true); bell(); },
  };

  function nav(name) {
    U.$$('[data-nav]').forEach((a) => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const a = U.$(`.pillnav a[data-nav="${name}"]`), ind = U.$('.pillnav .ind');
    if (a && ind) { ind.style.width = a.offsetWidth + 'px'; ind.style.transform = `translateX(${a.offsetLeft}px)`; }
  }
  window.addEventListener('resize', () => current && nav(current.name));

  /* ---------- persona, bell, theme ---------- */
  function who() {
    const p = S.persona();
    U.$('#who').innerHTML = `${av(p.name, 32)}<span class="txt"><span class="nm">${esc(p.name)}</span><br><span class="rl">${esc(p.role)}</span></span>`;
  }
  function bell() { const n = S.alerts().length; const b = U.$('#bell'); if (b) b.querySelector('.dot').hidden = !n; }
  function setShift(s) {
    document.documentElement.dataset.shift = s;
    try { localStorage.setItem('bwl-shift', s); } catch (e) { /* ignore */ }
    U.$$('[data-act="shift"]').forEach((b) => { const i = b.querySelector('[data-lucide], svg'); if (i) i.outerHTML = ic(s === 'day' ? 'moon' : 'sun', 17); const t = b.querySelector('.tip'); if (t) t.textContent = s === 'day' ? 'Night mode' : 'Day mode'; });
    U.icons();
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = s === 'day' ? '#edf4f8' : '#04336e';
    if (current && current.view.onTheme) current.view.onTheme();
  }

  /* ---------- search palette (Ctrl K) ---------- */
  function palette() {
    const pages = [
      { g: 'Pages', icon: 'layout-dashboard', l: 'Overview', s: 'Management dashboard', run: () => go('#/overview') },
      ...D.SERVICES.map((x) => ({ g: 'Pages', icon: x.icon, l: `Sales: ${x.name}`, s: 'Service sales desk', run: () => go('#/sales/' + x.id) })),
      { g: 'Pages', icon: 'kanban', l: 'Pipeline', s: 'All open deals', run: () => go('#/pipeline') },
      { g: 'Pages', icon: 'building-2', l: 'Customers', s: 'Accounts and prospects', run: () => go('#/customers') },
      { g: 'Pages', icon: 'megaphone', l: 'Marketing', s: 'Campaigns and enquiry inbox', run: () => go('#/marketing') },
      { g: 'Pages', icon: 'map', l: 'Fleet', s: 'Live driver tracking', run: () => go('#/fleet') },
    ];
    const actions = [
      { g: 'Actions', icon: 'inbox', l: 'New enquiry', run: S.newLead }, { g: 'Actions', icon: 'phone', l: 'Log a call', run: () => S.logCall() },
      { g: 'Actions', icon: 'file-text', l: 'New quote', run: () => S.quote() }, { g: 'Actions', icon: 'calendar-plus', l: 'Book a site visit', run: () => S.bookVisit() },
      { g: 'Actions', icon: 'truck', l: 'Dispatch a load', run: S.dispatch }, { g: 'Actions', icon: 'message-circle', l: 'WhatsApp a customer', run: () => S.whatsapp() },
      { g: 'Actions', icon: 'megaphone', l: 'New campaign', run: S.newCampaign }, { g: 'Actions', icon: 'download', l: 'Export pipeline', run: S.exportPipeline },
    ];
    const box = U.modal(`<div class="cmd"><label class="field">${ic('search', 17)}<input id="cmdQ" placeholder="Search customers, deals, drivers, waybills, or jump to a page" autocomplete="off" aria-label="Search" role="combobox" aria-controls="cmdRes" aria-expanded="true"></label><div class="res" id="cmdRes" role="listbox"></div><div class="foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div></div>`, { cls: 'top', label: 'Search' });
    const input = box.querySelector('#cmdQ'), res = box.querySelector('#cmdRes');
    let items = [], idx = 0;
    const find = (q) => {
      if (!q) return [...pages, ...actions];
      const has = (s) => s.toLowerCase().includes(q);
      const out = [...pages, ...actions].filter((x) => has(x.l));
      D.customers.filter((c) => has(`${c.name} ${c.city} ${c.industry} ${c.contacts.map((p) => p.name).join(' ')}`)).slice(0, 5).forEach((c) => out.push({ g: 'Customers', av: c.name, l: c.name, s: `${c.industry}, ${c.city} · ${c.status}`, run: () => S.openCust(c.id) }));
      D.deals.filter((d) => S.isOpen(d) && has(`${d.title} ${S.custName(d.cust)} ${d.id}`)).slice(0, 5).forEach((d) => out.push({ g: 'Deals', icon: D.SVC[d.svc].icon, l: d.title, s: `${S.custName(d.cust)} · ${D.STAGE[d.stage].name} · ${fmt.k(d.value)}`, run: () => S.openDeal(d.id) }));
      D.trips.filter((t) => { const dr = D.drivers.find((x) => x.id === t.driver); return has(`${t.id} ${dr.name} ${t.vehicle} ${S.custName(t.cust)}`); }).slice(0, 5).forEach((t) => { const dr = D.drivers.find((x) => x.id === t.driver); out.push({ g: 'Fleet', icon: 'truck', l: `${t.id} · ${dr.name}`, s: `${D.ROUTES[t.route].from} to ${D.ROUTES[t.route].to} · ${U.TRIP[t.status].l}`, run: () => go('#/fleet/' + t.id) }); });
      D.leads.filter((l) => has(`${l.company} ${l.contact}`)).slice(0, 4).forEach((l) => out.push({ g: 'Enquiries', icon: 'inbox', l: l.company, s: `${l.contact} · ${l.status}`, run: () => S.openLead(l.id) }));
      return out;
    };
    const draw = () => {
      let g = '';
      res.innerHTML = items.length ? items.map((x, i) => { const head = x.g !== g ? `<div class="grp">${esc(x.g)}</div>` : ''; g = x.g; return `${head}<button class="it" role="option" data-i="${i}" aria-selected="${i === idx}"><span class="ico">${x.av ? av(x.av, 32) : ic(x.icon, 16)}</span><span style="min-width:0"><b class="clip">${esc(x.l)}</b>${x.s ? `<span class="dim small clip">${esc(x.s)}</span>` : ''}</span></button>`; }).join('') : '<div class="empty">Nothing found.</div>';
      U.icons();
      const s = res.querySelector('[aria-selected=true]'); if (s) s.scrollIntoView({ block: 'nearest' });
    };
    const run = (i) => { const x = items[i]; if (!x) return; U.closeLayer(); setTimeout(x.run, 10); };
    input.addEventListener('input', () => { items = find(input.value.trim().toLowerCase()); idx = 0; draw(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(items.length - 1, idx + 1); draw(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); draw(); }
      if (e.key === 'Enter') { e.preventDefault(); run(idx); }
    });
    res.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) run(+b.dataset.i); });
    items = find(''); draw();
    setTimeout(() => input.focus(), 40);
  }
  const go = (h) => { U.closeLayer(); U.closeMenus(); if (location.hash === h) render(); else location.hash = h; };

  /* ---------- global actions ---------- */
  Object.assign(BW.act, {
    deal: (ds) => S.openDeal(ds.id),
    'deal-menu': (ds, el) => S.dealMenu(ds.id, el),
    cust: (ds) => S.openCust(ds.id),
    lead: (ds) => S.openLead(ds.id),
    'lead-convert': (ds) => S.convertLead(ds.id),
    'lead-dq': (ds) => { const l = D.leads.find((x) => x.id === ds.id); l.status = 'Disqualified'; S.save(); U.closeLayer(); BW.app.refresh(); U.toast(`${l.company} disqualified`); },
    go: (ds) => go(ds.href),
    won: (ds) => { U.closeLayer(); S.moveDeal(ds.id, 'won'); },
    reopen: (ds) => { U.closeLayer(); S.moveDeal(ds.id, 'negotiation'); },
    quote: (ds) => S.quote({ deal: ds.deal, cust: ds.cust, svc: ds.svc }),
    'new-deal': (ds) => S.newDeal({ svc: ds.svc, owner: ds.owner, cust: ds.cust }),
    'log-call': (ds) => S.logCall({ cust: ds.cust, deal: ds.deal }),
    visit: (ds) => S.bookVisit({ cust: ds.cust }),
    whatsapp: (ds) => S.whatsapp({ cust: ds.cust }),
    dispatch: () => S.dispatch(),
    'new-lead': () => S.newLead(),
    'new-campaign': () => S.newCampaign(),
    'add-cust': () => S.addCustomer(),
    export: () => S.exportPipeline(),
    search: () => palette(),
    shift: () => setShift(document.documentElement.dataset.shift === 'day' ? 'night' : 'day'),
    'save-note': (ds) => { const c = D.CUST[ds.id]; c.notes = U.$('#custNote').value.trim(); S.save(); U.toast('Note saved'); },
    'call-contact': (ds) => U.toast(`Calling ${ds.name} on ${ds.phone} (demo)`),
    'email-contact': (ds) => U.toast(`New email to ${ds.email} (demo)`),
    reset: () => {
      U.modal(`<div class="mhd"><div><h2 class="display">Reset the demo?</h2><p class="muted small">Every deal you moved, quote you sent and lead you added goes back to the starting sample data.</p></div></div><div class="factions" style="margin-top:18px"><button class="btn" data-close>Cancel</button><button class="btn acc" id="doReset">${ic('rotate-ccw', 15)}Reset demo data</button></div>`, { label: 'Reset demo' });
      U.$('#doReset').onclick = S.reset;
    },
    alerts: (ds, el) => {
      const list = S.alerts();
      U.pop(el, `<div class="phd"><h2>Needs attention</h2><span class="sub">${list.length}</span></div><ul class="feed">${list.map((a) => `<li class="hov" role="button" tabindex="0" ${a.href ? `data-act="go" data-href="${a.href}"` : `data-act="${a.act}" data-id="${a.id}"`} style="cursor:pointer"><span class="ico ${a.lvl}">${ic(a.icon, 15)}</span><div class="tx">${esc(a.text)}</div></li>`).join('')}</ul>`);
    },
    persona: (ds, el) => {
      U.menu(el, [
        { head: 'View the CRM as' },
        ...D.PERSONAS.map((p) => ({ html: `${av(p.name, 26)}<span><b style="color:var(--ink);font-weight:600">${esc(p.name)}</b><br><span class="dim small">${esc(p.role)}</span></span>`, on: S.state.persona === p.id, fn: () => { S.state.persona = p.id; S.save(); who(); go(p.home); U.toast(`Now viewing as ${p.name}, ${p.role}`); } })),
        '-',
        { label: document.documentElement.dataset.shift === 'day' ? 'Night mode' : 'Day mode', icon: 'sun-moon', fn: () => BW.act.shift() },
        { label: 'Reset demo data', icon: 'rotate-ccw', fn: () => BW.act.reset() },
      ]);
    },
    more: (ds, el) => U.menu(el, [
      { label: 'Customers', icon: 'building-2', fn: () => go('#/customers') },
      { label: 'Marketing', icon: 'megaphone', fn: () => go('#/marketing') },
      '-',
      { label: 'Search', icon: 'search', fn: palette },
      { label: 'New enquiry', icon: 'inbox', fn: S.newLead },
      { label: 'New quote', icon: 'file-text', fn: () => S.quote() },
      { label: 'Dispatch a load', icon: 'truck', fn: S.dispatch },
      '-',
      { label: document.documentElement.dataset.shift === 'day' ? 'Night mode' : 'Day mode', icon: 'sun-moon', fn: () => BW.act.shift() },
      { label: 'Reset demo data', icon: 'rotate-ccw', fn: () => BW.act.reset() },
    ]),
  });

  document.addEventListener('click', (e) => {
    if (Date.now() - (BW.dragEnd || 0) < 150) { e.preventDefault(); e.stopPropagation(); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = BW.act[el.dataset.act];
    if (!fn) return;
    if (!/^(SELECT|INPUT|TEXTAREA)$/.test(el.tagName)) e.preventDefault();
    fn(el.dataset, el, e);
  }, true);

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('[role=button][data-act]:not(button)')) { e.preventDefault(); t.click(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(); return; }
    if (e.key === '/' && !t.closest('input, textarea, select, [contenteditable]') && !U.$('#layer').innerHTML) { e.preventDefault(); palette(); }
  });

  window.addEventListener('scroll', () => U.$('#topbar').classList.toggle('stuck', window.scrollY > 8), { passive: true });
  window.addEventListener('hashchange', () => render());

  /* ---------- boot ---------- */
  S.load();
  who();
  bell();
  setShift(document.documentElement.dataset.shift === 'night' ? 'night' : 'day');
  if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', S.persona().home);
  render();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => current && nav(current.name));
})();
