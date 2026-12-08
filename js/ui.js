/* Bridgewater Logistics CRM demo: UI toolkit (format, icons, overlays, charts). */
(function () {
  'use strict';
  const BW = window.BW;
  const D = BW.data;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- formatting (South African style: R, space thousands) ---------- */
  const NB = ' ';
  const group = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const two = (n) => String(n).padStart(2, '0');
  const fmt = {
    money: (v) => (v < 0 ? '-' : '') + 'R' + NB + group(Math.abs(v)),
    k: (v) => {
      const a = Math.abs(v);
      if (a >= 1e6) return 'R' + NB + (v / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'm';
      if (a >= 1e3) return 'R' + NB + Math.round(v / 1e3) + 'k';
      return 'R' + NB + Math.round(v);
    },
    num: (v) => group(v),
    pct: (v, d = 0) => (+v).toFixed(d) + '%',
    date: (ts) => { const d = new Date(ts); return `${d.getDate()} ${D.MON[d.getMonth()]}`; },
    day: (ts) => { const d = new Date(ts); return `${DAYS[d.getDay()]} ${d.getDate()} ${D.MON[d.getMonth()]}`; },
    time: (ts) => { const d = new Date(ts); return `${two(d.getHours())}:${two(d.getMinutes())}`; },
    rel: (ts) => {
      const d = Math.round((new Date(ts).setHours(0, 0, 0, 0) - D.TODAY) / D.DAY);
      if (d === 0) return 'today'; if (d === 1) return 'tomorrow'; if (d === -1) return 'yesterday';
      return d > 0 ? `in ${d} days` : `${-d} days ago`;
    },
    ago: (ts) => {
      const m = Math.round((Date.now() - ts) / 6e4);
      if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
      const h = Math.floor(m / 60); if (h < 24) return `${h} h ago`;
      return fmt.rel(ts);
    },
    dur: (mins) => { mins = Math.max(0, Math.round(mins)); const h = Math.floor(mins / 60), m = mins % 60; return h ? `${h}h ${two(m)}m` : `${m} min`; },
  };

  /* ---------- small HTML builders ---------- */
  const ic = (name, size = 16, extra = '') => `<i data-lucide="${name}" width="${size}" height="${size}" aria-hidden="true" ${extra}></i>`;
  const icons = () => { if (window.lucide) window.lucide.createIcons({ attrs: { 'stroke-width': 2 } }); };
  const TONES = ['#a9cdef', '#a5dfc1', '#f3a58a', '#f2d38a', '#cdb6ee', '#f5b8cf', '#9fd8de', '#c9d6a3'];
  const hash = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
  const initials = (n) => String(n).replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean).filter((w) => w[0] === w[0].toUpperCase()).slice(0, 2).map((w) => w[0]).join('') || '?';
  const av = (name, size = 28) => `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px;background:${TONES[hash(name) % TONES.length]}" title="${esc(name)}">${initials(name)}</span>`;
  const chip = (text, tone = 'ghost', icon) => `<span class="chip ${tone}">${icon ? ic(icon, 12) : ''}${esc(text)}</span>`;
  const sw = (svc) => `<span class="sw" style="background:var(--${D.SVC[svc].c})"></span>`;
  const svcColor = (svc) => `var(--${D.SVC[svc].c})`;
  const meter = (pct, cls = '') => `<span class="meter ${cls}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></span>`;

  const STAGE_TONE = { enquiry: 'blue', qualified: 'yellow', quoted: 'orange', negotiation: 'violet', won: 'green', lost: 'red' };
  const stageChip = (s) => chip(D.STAGE[s].name, STAGE_TONE[s]);
  const QUOTE_TONE = { Draft: 'ghost', Sent: 'blue', Viewed: 'yellow', Revised: 'orange', Accepted: 'green', Declined: 'red', Expired: 'ghost' };
  const LEAD_TONE = { New: 'acc', Contacted: 'blue', Qualified: 'yellow', Converted: 'green', Disqualified: 'ghost' };
  const CUST_TONE = { Active: 'green', Prospect: 'blue', 'At risk': 'red' };
  const TRIP = {
    transit: { l: 'On route', tone: 'green', icon: 'navigation', col: 'var(--good-dot)' },
    loading: { l: 'Loading', tone: 'blue', icon: 'package', col: 'var(--info-dot)' },
    offloading: { l: 'Offloading', tone: 'blue', icon: 'package-open', col: 'var(--info-dot)' },
    border: { l: 'At border', tone: 'yellow', icon: 'flag', col: 'var(--warn-dot)' },
    delayed: { l: 'Delayed', tone: 'red', icon: 'clock', col: 'var(--bad-dot)' },
    delivered: { l: 'Delivered', tone: 'green', icon: 'package-check', col: 'var(--good-dot)' },
  };
  const tripChip = (s) => chip(TRIP[s].l, TRIP[s].tone, TRIP[s].icon);

  /* ---------- overlays: drawer, modal, menu, popover, toast ---------- */
  let lastFocus = null;
  let onLayerClose = null;
  function openLayer(kind, html, opts = {}) {
    closeMenus();
    const layer = $('#layer');
    lastFocus = document.activeElement;
    onLayerClose = opts.onClose || null;
    layer.innerHTML = `<div class="scrim" data-close></div><div class="${kind} ${opts.cls || ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.label || '')}">${html}</div>`;
    document.body.classList.add('locked');
    icons();
    const box = layer.lastElementChild;
    requestAnimationFrame(() => layer.classList.add('in'));
    const f = box.querySelector('[autofocus], input:not([type=hidden]), select, textarea, button');
    if (f && !opts.noFocus) setTimeout(() => f.focus({ preventScroll: true }), 30);
    return box;
  }
  function closeLayer() {
    const layer = $('#layer');
    if (!layer.innerHTML) return;
    layer.classList.remove('in');
    layer.innerHTML = '';
    document.body.classList.remove('locked');
    if (onLayerClose) { const f = onLayerClose; onLayerClose = null; f(); }
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  const drawer = (html, opts) => openLayer('drawer', html, opts);
  const modal = (html, opts) => openLayer('modal', html, opts);

  function closeMenus() { $$('.menu, .pop').forEach((m) => m.remove()); $$('[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false')); }
  function place(el, anchor, align = 'right') {
    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    let left = align === 'right' ? r.right - w : r.left;
    let top = r.bottom + 8;
    if (top + h > window.innerHeight - 10) top = Math.max(10, r.top - h - 8);
    left = Math.max(10, Math.min(window.innerWidth - w - 10, left));
    el.style.left = left + 'px'; el.style.top = top + 'px';
  }
  function menu(anchor, items, align) {
    const open = anchor.getAttribute('aria-expanded') === 'true';
    closeMenus();
    if (open) return;
    const el = document.createElement('div');
    el.className = 'menu'; el.setAttribute('role', 'menu');
    el.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : it.head ? `<div class="mh">${esc(it.head)}</div>` : `<button role="menuitem" data-i="${i}" ${it.on ? 'aria-checked="true"' : ''}>${it.icon ? ic(it.icon, 15) : ''}${it.html || esc(it.label)}${it.on ? `<span class="ok">${ic('check', 14)}</span>` : ''}</button>`).join('');
    document.body.appendChild(el);
    icons();
    place(el, anchor, align);
    anchor.setAttribute('aria-expanded', 'true');
    el.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; const it = items[+b.dataset.i]; closeMenus(); it.fn && it.fn(); });
    const first = el.querySelector('button'); if (first) first.focus({ preventScroll: true });
  }
  function pop(anchor, html, cls = '') {
    const open = anchor.getAttribute('aria-expanded') === 'true';
    closeMenus();
    if (open) return null;
    const el = document.createElement('div');
    el.className = 'pop ' + cls;
    el.innerHTML = html;
    document.body.appendChild(el);
    icons();
    place(el, anchor);
    anchor.setAttribute('aria-expanded', 'true');
    return el;
  }
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.menu, .pop, [aria-expanded="true"]')) closeMenus(); });
  window.addEventListener('resize', closeMenus);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if ($('.menu, .pop')) return closeMenus();
    closeLayer();
  });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeLayer(); });

  function toast(msg, action) {
    const host = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    const kill = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); };
    if (action) el.querySelector('button').onclick = () => { kill(); action.fn(); };
    setTimeout(kill, action ? 6000 : 3800);
  }

  /* ---------- generic form modal ---------- */
  function fieldHtml(f) {
    const id = 'f_' + f.k;
    const req = f.required ? 'required' : '';
    let input;
    if (f.type === 'select') {
      input = `<select class="inp" id="${id}" name="${f.k}" ${req}>${f.options.map((o) => { const v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o; return `<option value="${esc(v)}" ${String(v) === String(f.value) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
    } else if (f.type === 'textarea') {
      input = `<textarea class="inp" id="${id}" name="${f.k}" rows="${f.rows || 3}" placeholder="${esc(f.placeholder || '')}" ${req}>${esc(f.value || '')}</textarea>`;
    } else {
      input = `<input class="inp" id="${id}" name="${f.k}" type="${f.type || 'text'}" value="${esc(f.value == null ? '' : f.value)}" placeholder="${esc(f.placeholder || '')}" ${f.min != null ? `min="${f.min}"` : ''} ${f.step ? `step="${f.step}"` : ''} ${req}>`;
    }
    return `<div class="${f.full ? 'full' : ''}"><label class="lab" for="${id}">${esc(f.label)}</label>${input}<div class="err" hidden></div></div>`;
  }
  function form(cfg) {
    const html = `<div class="mhd"><div><h2 class="display">${esc(cfg.title)}</h2>${cfg.sub ? `<p class="muted small">${esc(cfg.sub)}</p>` : ''}</div><button class="iconbtn sm" data-close aria-label="Close">${ic('x', 16)}</button></div>
      <form class="form" novalidate>${cfg.fields.map(fieldHtml).join('')}${cfg.after || ''}
      <div class="full factions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn acc">${ic(cfg.icon || 'check', 15)}${esc(cfg.submit || 'Save')}</button></div></form>`;
    const box = modal(html, { label: cfg.title, cls: cfg.wide ? 'wide' : '' });
    const f = box.querySelector('form');
    const read = () => Object.fromEntries(cfg.fields.map((x) => [x.k, f.elements[x.k].value.trim()]));
    if (cfg.onInput) { f.addEventListener('input', () => cfg.onInput(read(), box)); cfg.onInput(read(), box); }
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      cfg.fields.forEach((x) => {
        const el = f.elements[x.k]; const err = el.parentElement.querySelector('.err');
        const bad = x.required && !el.value.trim();
        err.hidden = !bad; err.textContent = bad ? `${x.label} is required` : '';
        if (bad && ok) { el.focus(); ok = false; }
      });
      if (!ok) return;
      if (cfg.onSubmit(read(), box) !== false) closeLayer();
    });
    return box;
  }

  /* ---------- charts (hand-built SVG, matches the panel style) ---------- */
  const observers = [];
  function watch(el, draw) {
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) > 4) { w = el.clientWidth; draw(); } });
    ro.observe(el); observers.push(ro);
  }
  function clearCharts() { observers.splice(0).forEach((o) => o.disconnect()); }
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p;
    return (n <= 1 ? 1 : n <= 1.5 ? 1.5 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 3 ? 3 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 6 ? 6 : n <= 8 ? 8 : 10) * p;
  }
  function tipAt(el, tip, px) {
    const cw = el.clientWidth, tw = tip.offsetWidth;
    let left = px + 16; if (left + tw > cw) left = px - tw - 16;
    tip.style.left = Math.max(0, left) + 'px';
  }

  function area(el, cfg) {
    const f = cfg.fmt || fmt.k, tf = cfg.tipFmt || fmt.money;
    el.classList.add('chart');
    const draw = () => {
      const W = Math.max(260, el.clientWidth), H = cfg.height || 240;
      const pl = 56, pr = 14, pt = 12, pb = 28;
      const n = cfg.labels.length;
      const lo = 0, hi = niceMax(Math.max(...cfg.series.flatMap((s) => s.values)) * 1.04);
      const X = (i) => pl + (n === 1 ? (W - pl - pr) / 2 : ((W - pl - pr) * i) / (n - 1));
      const Y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo));
      let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(cfg.aria || '')}">`;
      for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4, y = Y(v).toFixed(1); s += `<line class="grid-l" x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}"/><text x="${pl - 10}" y="${+y + 4}" text-anchor="end">${f(v)}</text>`; }
      const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - pl - pr) / 44))));
      cfg.labels.forEach((l, i) => { if ((n - 1 - i) % every === 0) s += `<text x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`; });
      cfg.series.forEach((se) => {
        const pts = se.values.map((v, i) => [X(i), Y(v)]);
        const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
        if (se.fill) s += `<path d="${d}L${X(n - 1).toFixed(1)},${Y(lo)}L${X(0)},${Y(lo)}Z" style="fill:${se.color};opacity:.12"/>`;
        s += `<path d="${d}" style="fill:none;stroke:${se.color};stroke-width:${se.thin ? 1.5 : 2};stroke-linejoin:round;stroke-linecap:round;${se.faint ? 'opacity:.75' : ''}"/>`;
        if (!se.faint) { const p = pts[n - 1]; s += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" style="fill:${se.color};stroke:var(--chart-dot);stroke-width:2"/>`; }
      });
      s += `<g class="hv" style="display:none"><line y1="${pt}" y2="${H - pb}" style="stroke:var(--chart-guide);stroke-width:1"/>${cfg.series.map((se) => `<circle r="4.5" style="fill:${se.color};stroke:var(--chart-dot);stroke-width:2"/>`).join('')}</g>`;
      s += `<rect x="${pl - 12}" y="0" width="${W - pl - pr + 24}" height="${H}" fill="transparent"/></svg><div class="ctip" hidden></div>`;
      el.innerHTML = s;
      const svg = el.querySelector('svg'), g = el.querySelector('.hv'), tip = el.querySelector('.ctip');
      svg.addEventListener('pointermove', (ev) => {
        const r = svg.getBoundingClientRect(), sc = W / r.width;
        const i = Math.max(0, Math.min(n - 1, Math.round((((ev.clientX - r.left) * sc - pl) / (W - pl - pr)) * (n - 1))));
        g.style.display = '';
        const ln = g.querySelector('line'); ln.setAttribute('x1', X(i)); ln.setAttribute('x2', X(i));
        g.querySelectorAll('circle').forEach((c, k) => { c.setAttribute('cx', X(i)); c.setAttribute('cy', Y(cfg.series[k].values[i])); });
        tip.hidden = false;
        tip.innerHTML = `<div class="dim small">${esc(cfg.tipLabels ? cfg.tipLabels[i] : cfg.labels[i])}</div>` + cfg.series.map((se) => `<div class="row"><span class="k" style="background:${se.color}"></span>${esc(se.name)}&nbsp;<b>${tf(se.values[i])}</b></div>`).join('') + (cfg.tipExtra ? cfg.tipExtra(i) : '');
        tipAt(el, tip, X(i) / sc);
        tip.style.top = '4px';
      });
      svg.addEventListener('pointerleave', () => { g.style.display = 'none'; tip.hidden = true; });
    };
    draw(); watch(el, draw);
  }

  function bars(el, cfg) {
    const f = cfg.fmt || fmt.k, tf = cfg.tipFmt || fmt.money;
    el.classList.add('chart');
    const draw = () => {
      const W = Math.max(240, el.clientWidth), H = cfg.height || 200;
      const pl = 52, pr = 8, pt = 12, pb = 26;
      const n = cfg.values.length;
      const top = Math.max(...cfg.values, ...(cfg.ref || [0]));
      const hi = cfg.int ? Math.max(4, Math.ceil((top * 1.05) / 4) * 4) : niceMax(top * 1.06); // counts get whole-number ticks
      const band = (W - pl - pr) / n, bw = Math.min(24, band * 0.56);
      const Y = (v) => pt + (H - pt - pb) * (1 - v / hi);
      const y0 = Y(0);
      let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(cfg.aria || '')}">`;
      for (let k = 0; k <= 4; k++) { const v = (hi * k) / 4, y = Y(v).toFixed(1); s += `<line class="grid-l" x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}"/><text x="${pl - 10}" y="${+y + 4}" text-anchor="end">${f(v)}</text>`; }
      cfg.values.forEach((v, i) => {
        const x = pl + band * i + (band - bw) / 2, y = Y(v), h = y0 - y, r = Math.min(4, h);
        const op = cfg.hiLast && i < n - 1 ? 'opacity:.5' : '';
        if (h > 0.5) s += `<path d="M${x.toFixed(1)},${y0} V${(y + r).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)} H${(x + bw - r).toFixed(1)} Q${(x + bw).toFixed(1)},${y.toFixed(1)} ${(x + bw).toFixed(1)},${(y + r).toFixed(1)} V${y0} Z" style="fill:${cfg.colors ? cfg.colors[i] : cfg.color};${op}"/>`;
        if (cfg.ref) { const ry = Y(cfg.ref[i]).toFixed(1); s += `<line x1="${(x - 6).toFixed(1)}" x2="${(x + bw + 6).toFixed(1)}" y1="${ry}" y2="${ry}" style="stroke:var(--chart-strong);stroke-width:2;stroke-linecap:round"/>`; }
        s += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(cfg.labels[i])}</text>`;
        s += `<rect data-i="${i}" x="${(pl + band * i).toFixed(1)}" y="${pt}" width="${band.toFixed(1)}" height="${H - pt - pb}" fill="transparent"/>`;
      });
      s += `<line x1="${pl}" x2="${W - pr}" y1="${y0}" y2="${y0}" style="stroke:var(--chart-guide);stroke-width:1"/></svg><div class="ctip" hidden></div>`;
      el.innerHTML = s;
      const svg = el.querySelector('svg'), tip = el.querySelector('.ctip');
      svg.addEventListener('pointermove', (ev) => {
        const rct = ev.target.closest('rect[data-i]');
        if (!rct) { tip.hidden = true; return; }
        const i = +rct.dataset.i, sc = W / svg.getBoundingClientRect().width;
        tip.hidden = false;
        tip.innerHTML = `<div class="dim small">${esc(cfg.tipLabels ? cfg.tipLabels[i] : cfg.labels[i])}</div><div class="row"><span class="k" style="background:${cfg.colors ? cfg.colors[i] : cfg.color}"></span>${esc(cfg.name || 'Value')}&nbsp;<b>${tf(cfg.values[i])}</b></div>` + (cfg.ref ? `<div class="row"><span class="k" style="background:var(--chart-strong)"></span>${esc(cfg.refName || 'Target')}&nbsp;<b>${tf(cfg.ref[i])}</b></div>` : '');
        tipAt(el, tip, (pl + band * i + band / 2) / sc);
        tip.style.top = '4px';
      });
      svg.addEventListener('pointerleave', () => { tip.hidden = true; });
    };
    draw(); watch(el, draw);
  }

  function spark(values, o = {}) {
    const w = o.w || 96, h = o.h || 30, p = 4;
    const max = Math.max(...values), min = Math.min(...values), rg = max - min || 1;
    const pts = values.map((v, i) => [p + ((w - 2 * p) * i) / (values.length - 1), p + (h - 2 * p) * (1 - (v - min) / rg)]);
    const last = pts[pts.length - 1];
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts.map((q) => q.map((n) => n.toFixed(1)).join(',')).join(' ')}" style="fill:none;stroke:${o.color || 'var(--chart-strong)'};stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round;opacity:.8"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3" style="fill:${o.dot || 'var(--acc)'}"/></svg>`;
  }

  function ring(pct, o = {}) {
    const size = o.size || 72, sw2 = o.stroke || 7, r = (size - sw2) / 2, c = 2 * Math.PI * r;
    const v = Math.max(0, Math.min(100, pct));
    return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" style="fill:none;stroke:var(--chart-track);stroke-width:${sw2}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" transform="rotate(-90 ${size / 2} ${size / 2})" style="fill:none;stroke:${o.color || 'var(--acc)'};stroke-width:${sw2};stroke-linecap:round;stroke-dasharray:${((c * v) / 100).toFixed(1)} ${c.toFixed(1)}"/></svg>`;
  }

  const hbars = (rows) => `<div class="hbars">${rows.map((r) => `<div class="hb"><div class="hb-l">${r.sw || ''}<span class="clip">${esc(r.label)}</span></div><div class="hb-t"><i style="width:${Math.max(1.5, Math.min(100, (r.value / (r.max || 1)) * 100)).toFixed(1)}%;background:${r.color || 'var(--acc)'}"></i></div><div class="hb-v tnum">${esc(r.text)}</div></div>`).join('')}</div>`;

  /* ---------- csv download ---------- */
  function downloadCsv(name, rows) {
    const csv = rows.map((r) => r.map((c) => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  BW.ui = { $, $$, esc, fmt, ic, icons, av, chip, sw, svcColor, meter, stageChip, QUOTE_TONE, LEAD_TONE, CUST_TONE, TRIP, tripChip, initials,
    drawer, modal, closeLayer, menu, pop, closeMenus, toast, form, area, bars, spark, ring, hbars, clearCharts, downloadCsv };
  BW.act = BW.act || {};
  BW.views = BW.views || {};
})();
