/* Fleet: live driver tracking on a map, trip detail, control room feed, scorecards. */
(function () {
  'use strict';
  const BW = window.BW, D = BW.data, U = BW.ui, S = BW.S;
  const { esc, fmt, ic, av, chip, meter } = U;
  const SIM = 45; // simulated seconds per real second, so trucks visibly move
  const SVG_ATTR = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
  const TRUCK = `<svg ${SVG_ATTR}><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`;
  const WH = `<svg ${SVG_ATTR}><path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/></svg>`;
  const STATUS_COL = { transit: '#19a35b', loading: '#2a8fd6', offloading: '#2a8fd6', border: '#e0a400', delayed: '#e0533a', delivered: '#19a35b' };
  const FILTERS = [['all', 'All'], ['moving', 'Moving'], ['attention', 'Attention'], ['site', 'On site'], ['done', 'Done']];
  const FF = { all: () => true, moving: (t) => t.status === 'transit', attention: (t) => t.status === 'delayed' || t.status === 'border', site: (t) => t.status === 'loading' || t.status === 'offloading', done: (t) => t.status === 'delivered' };

  let map = null, tiles = null, markers = {}, lines = [], sel = null, filter = 'all', timer = null, tickN = 0;

  const drv = (t) => D.drivers.find((d) => d.id === t.driver);
  const R = (t) => D.ROUTES[t.route];
  const total = (r) => r.cum[r.cum.length - 1];
  const borderP = (r) => (r.border ? r.cum[r.pts.indexOf(r.border)] / total(r) : null);
  function pos(t) {
    const r = R(t), x = Math.max(0, Math.min(1, t.progress)) * total(r);
    let i = 1; while (i < r.cum.length - 1 && r.cum[i] < x) i++;
    const a = r.coords[i - 1], b = r.coords[i], f = (x - r.cum[i - 1]) / (r.cum[i] - r.cum[i - 1] || 1);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  const kmLeft = (t) => Math.max(0, Math.round(R(t).km * (1 - t.progress)));
  const eta = (t) => t.status === 'delivered' ? t.doneAt : t.status === 'offloading' ? Date.now() : Date.now() + (t.status === 'loading' ? 40 * 6e4 : 0) + (kmLeft(t) / t.avg) * 36e5 + (t.status === 'border' ? 50 * 6e4 : 0) + (t.status === 'delayed' ? 25 * 6e4 : 0);
  const etaText = (t) => t.status === 'delivered' ? `Delivered ${fmt.time(t.doneAt)}` : t.status === 'offloading' ? 'Offloading now' : t.status === 'loading' ? `Departs about ${fmt.time(Date.now() + 40 * 6e4)}` : `ETA ${fmt.time(eta(t))}${fmt.rel(eta(t)) === 'today' ? '' : ' ' + fmt.rel(eta(t))}`;
  const lateText = (t) => t.status === 'delayed' ? `${fmt.dur(t.delayMin)} late` : t.status === 'border' ? `${fmt.dur(t.borderWait)} at border` : '';
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#0081c1';

  /* ---------- markup ---------- */
  function jobHtml(t) {
    const d = drv(t), r = R(t);
    return `<button class="job" data-act="trip" data-id="${t.id}" aria-pressed="${t.id === sel}">
      <span class="tk-ic" style="background:${STATUS_COL[t.status]}">${ic('truck', 18)}</span>
      <span class="grow"><span class="between"><b class="clip">${esc(d.name)}</b><span data-chip>${U.tripChip(t.status)}</span></span>
      <span class="dim small clip">${esc(t.vehicle)} · ${esc(t.vlabel)}</span>
      <span class="small clip">${esc(r.from.replace(' depot', ''))} to ${esc(r.to)} · ${esc(S.custName(t.cust))}</span>
      <span class="row">${meter(t.progress * 100, t.status === 'delayed' ? 'hot' : t.status === 'border' ? 'warm' : '')}<span class="small tnum muted" data-eta style="white-space:nowrap">${etaText(t)}</span></span></span>
    </button>`;
  }
  const listHtml = () => { const ts = D.trips.filter(FF[filter]); return ts.length ? ts.map(jobHtml).join('') : '<div class="panel empty">No trucks in this view.</div>'; };

  function detailHtml(t) {
    if (!t) return '<div class="empty">Pick a truck on the left or on the map.</div>';
    const d = drv(t), r = R(t), bp = borderP(r);
    const steps = [['Loaded', t.status !== 'loading'], ['Departed', !!t.departed]];
    if (r.border) steps.push([D.PL[r.border][2].replace(' border', ' border post'), t.progress > bp + 0.0001 || t.status === 'offloading' || t.status === 'delivered']);
    steps.push(['Arrived', t.status === 'offloading' || t.status === 'delivered'], ['POD signed', t.status === 'delivered']);
    const firstOpen = steps.findIndex((s) => !s[1]);
    const prdpDays = Math.round((d.prdp - D.TODAY) / D.DAY);
    const drivePct = Math.min(100, (t.driveMin / 540) * 100);
    return `<div class="fl-detail">
      <div>
        <div class="row" style="gap:12px">${av(d.name, 44)}<div style="flex:1;min-width:0"><div class="mid clip">${esc(d.name)}</div><div class="muted small clip">${esc(t.vehicle)} · ${esc(t.vmake)} · ${esc(t.vlabel)}</div></div>${U.tripChip(t.status)}</div>
        <div class="steps mt" style="--n:${steps.length}">${steps.map((s, i) => `<div class="${s[1] ? 'done' : i === firstOpen ? 'next' : ''}">${esc(s[0])}</div>`).join('')}</div>
        ${t.status === 'delayed' ? `<div class="note mt" style="border-color:#e0533a55"><b class="bad">${fmt.dur(t.delayMin)} behind plan.</b> ${esc(t.delayWhy)}. Customer has been sent a revised ETA.</div>` : ''}
        ${t.status === 'border' ? `<div class="note mt" style="border-color:#e0a40055"><b class="warn">Waiting at ${esc(D.PL[r.border][2])} for ${fmt.dur(t.borderWait)}.</b> Clearing agent has the documents. Typical wait this week is about 3 hours.</div>` : ''}
        <div class="kv mt">
          <div><span>Customer</span><b><button data-act="cust" data-id="${t.cust}" style="text-decoration:underline;text-underline-offset:3px">${esc(S.custName(t.cust))}</button></b></div>
          <div><span>Waybill</span><b class="mono">${t.id}</b></div>
          <div><span>Cargo</span><b>${esc(t.cargo)}</b></div>
          <div><span>Load</span><b>${t.pallets} pallets, ${t.weight}t</b></div>
          <div><span>Route</span><b>${esc(r.road)}, ${r.km} km</b></div>
          <div><span>Cargo value</span><b>${fmt.k(t.value)}${t.value >= 4e6 ? ' (TAPA)' : ''}</b></div>
          <div><span>Licence</span><b>${esc(d.licence)}</b></div>
          <div><span>PrDP</span><b class="${prdpDays < 30 ? 'bad' : prdpDays < 60 ? 'warn' : ''}">expires ${fmt.date(d.prdp)}</b></div>
        </div>
      </div>
      <div>
        <div class="tele">
          <div class="stat"><div class="l">Speed</div><div class="v tnum" data-tl="speed">${t.speed} km/h</div><div class="s">${t.speed > 80 ? '<span class="bad">over 80 limit</span>' : 'heavy vehicle limit 80'}</div></div>
          <div class="stat"><div class="l">ETA</div><div class="v tnum" data-tl="eta">${t.status === 'delivered' ? fmt.time(t.doneAt) : fmt.time(eta(t))}</div><div class="s" data-tl="late">${lateText(t) || 'on plan'}</div></div>
          <div class="stat"><div class="l">Distance left</div><div class="v tnum" data-tl="km">${fmt.num(kmLeft(t))} km</div><div class="s">of ${r.km} km</div></div>
          <div class="stat"><div class="l">Driving today</div><div class="v tnum" data-tl="drive">${fmt.dur(t.driveMin)}</div><div class="s"><span class="row">${meter(drivePct, drivePct > 85 ? 'hot' : drivePct > 70 ? 'warm' : 'ok')}</span></div></div>
          <div class="stat"><div class="l">Fuel</div><div class="v tnum" data-tl="fuel">${Math.round(t.fuel)}%</div><div class="s">tank level</div></div>
          ${t.temp != null ? `<div class="stat"><div class="l">Reefer temp</div><div class="v tnum">${t.temp.toFixed(1)}°C</div><div class="s good">in range</div></div>` : `<div class="stat"><div class="l">Cab camera</div><div class="v"><span class="live" style="font-size:15px;color:var(--ink)">Live</span></div><div class="s">control room 24/7</div></div>`}
        </div>
        <div class="row mt" style="flex-wrap:wrap;gap:8px">
          <button class="btn sm" data-act="call-contact" data-name="${esc(d.name)}" data-phone="${esc(d.phone)}">${ic('phone', 15)}Call driver</button>
          <button class="btn sm" data-act="share-eta" data-id="${t.id}">${ic('share-2', 15)}Send ETA to customer</button>
          <button class="btn sm" data-act="incident" data-id="${t.id}">${ic('siren', 15)}Log incident</button>
        </div>
      </div>
    </div>`;
  }

  const feedItem = (f, isNew) => `<li class="${isNew ? 'new' : ''} hov" ${f.trip ? `role="button" tabindex="0" data-act="trip" data-id="${f.trip}" style="cursor:pointer"` : ''}><span class="ico ${f.lvl}">${ic(f.icon, 15)}</span><div class="tx">${esc(f.text)}<div class="tm">${fmt.ago(f.t)}</div></div></li>`;
  const deliveredHtml = () => D.delivered.slice(0, 8).map((p) => `<li><span class="ico ${p.ontime ? 'good' : 'warn'}">${ic('package-check', 15)}</span><div class="tx"><b>${esc(p.cust)}</b>, ${esc(p.place)}<div class="tm">${p.wb} · signed by ${esc(p.by)} at ${fmt.time(p.t)}${p.ontime ? '' : ' · late'}</div></div></li>`).join('') || '<li class="dim small">Nothing delivered yet today.</li>';

  function render(params) {
    sel = params[0] && D.trips.find((t) => t.id === params[0]) ? params[0] : (sel && D.trips.find((t) => t.id === sel) ? sel : (D.trips.find((t) => t.status === 'delayed') || D.trips[0]).id);
    const moving = D.trips.filter((t) => ['transit', 'delayed', 'border'].includes(t.status));
    const ontime = D.drivers.reduce((s, d) => s + d.ontime, 0) / D.drivers.length;
    const kmToday = D.trips.reduce((s, t) => s + Math.min(t.driveMin, 600) / 60 * t.avg, 0);
    const att = D.trips.filter(FF.attention).length;
    const t = D.trips.find((x) => x.id === sel);
    const drivers = [...D.drivers].sort((a, b) => b.safety - a.safety);
    return `
    <section class="phead">
      <h1 class="ptitle"><span class="ln"><span>Fleet</span></span><span class="ln"><span>live tracking</span></span></h1>
      <div class="kpis">
        <div class="kpi"><span class="ic">${ic('truck', 19)}</span><div><div class="n">${moving.length} of ${D.vehicles.length}</div><div class="l">Trucks on the road</div></div></div>
        <div class="kpi"><span class="ic">${ic('circle-check', 19)}</span><div><div class="n">${fmt.pct(ontime, 1)}</div><div class="l">On time, 30 days</div></div></div>
        <div class="kpi"><span class="ic">${ic('triangle-alert', 19)}</span><div><div class="n">${att} ${att ? chip('Watch', 'red') : ''}</div><div class="l">Delayed or at a border</div></div></div>
        <div class="kpi"><span class="ic">${ic('route', 19)}</span><div><div class="n">${fmt.num(Math.round(kmToday / 10) * 10)} km</div><div class="l">Driven today</div></div></div>
        <div class="kpi"><span class="ic">${ic('package-check', 19)}</span><div><div class="n">${D.delivered.length}</div><div class="l">PODs signed today</div></div></div>
      </div>
    </section>
    <section class="floor">
      <div>
        <div class="toolbar" style="margin-bottom:10px"><div class="seg" role="group" aria-label="Filter trucks" style="flex-wrap:wrap">${FILTERS.map(([k, l]) => `<button data-act="fl-filter" data-f="${k}" aria-pressed="${filter === k}">${l}</button>`).join('')}</div></div>
        <div class="joblist" id="jobs">${listHtml()}</div>
      </div>
      <div class="panel" style="--i:1">
        <div class="phd"><h2>Live map</h2><span class="live">Live, updates every second</span><button class="btn xs" data-act="dispatch">${ic('plus', 13)}Dispatch a load</button></div>
        <div class="mapwrap"><div class="map" id="map" role="region" aria-label="Map of trucks on the road"></div>
          <div class="maptools"><button class="btn xs" data-act="fl-fit">${ic('scan', 13)}Show all</button></div>
          <div class="maplegend">${[['transit', 'On route'], ['delayed', 'Delayed'], ['border', 'At border'], ['loading', 'Loading or offloading']].map(([k, l]) => `<span class="it"><span class="sw" style="background:${STATUS_COL[k]}"></span>${l}</span>`).join('')}<span class="it"><span class="sw" style="background:#04336e;border-radius:3px"></span>Depot</span></div>
        </div>
        <div id="tripDetail">${detailHtml(t)}</div>
      </div>
    </section>
    <section class="fleet-under">
      <div class="panel" style="--i:2"><div class="phd"><h2>Control room</h2><span class="live">24/7</span></div><ul class="feed" id="ctrlFeed">${D.controlFeed.slice(0, 10).map((f) => feedItem(f)).join('')}</ul></div>
      <div class="panel" style="--i:3"><div class="phd"><h2>Driver scorecards</h2><span class="sub">this month</span></div>
        <div class="scrollx"><table class="tbl"><thead><tr><th>Driver</th><th class="r">Trips</th><th class="r">Km</th><th class="r">On time</th><th>Safety</th><th class="r">Events</th><th>PrDP</th></tr></thead><tbody>
        ${drivers.map((d) => { const days = Math.round((d.prdp - D.TODAY) / D.DAY); return `<tr><td><span class="row">${av(d.name, 26)}<span><span class="nm">${esc(d.name)}</span><div class="dim small">${d.branch === 'CPT' ? 'Cape Town' : 'Kempton Park'} · ${d.years} yrs</div></span></span></td><td class="r">${d.tripsMTD}</td><td class="r">${fmt.num(d.kmMTD)}</td><td class="r">${d.ontime}%</td><td class="w-meter"><span class="row">${meter(d.safety, d.safety < 80 ? 'hot' : d.safety < 88 ? 'warm' : 'ok')}<b class="small tnum">${d.safety}</b></span></td><td class="r">${d.harsh + d.speeding}</td><td>${days < 30 ? chip(fmt.rel(d.prdp), 'red', 'id-card') : days < 60 ? chip(fmt.date(d.prdp), 'yellow') : `<span class="small muted">${fmt.date(d.prdp)}</span>`}</td></tr>`; }).join('')}
        </tbody></table></div>
      </div>
      <div class="stack">
        <div class="panel" style="--i:4"><div class="phd"><h2>Delivered today</h2><span class="sub">electronic POD</span></div><ul class="feed" id="podFeed">${deliveredHtml()}</ul></div>
        <div class="panel" style="--i:5"><div class="phd"><h2>At the depot</h2></div>${D.depotIdle.map((v) => `<div class="rowlink"><span class="ico">${ic('truck', 15)}</span><span class="grow"><b class="clip">${esc(v.reg)}</b><span class="dim small clip">${esc(v.label)} · ${v.branch === 'CPT' ? 'Airport City' : 'Kempton Park'}</span></span><span class="small ${v.why === 'Available' ? 'good' : 'muted'}">${esc(v.why)}</span></div>`).join('')}</div>
      </div>
    </section>`;
  }

  /* ---------- map ---------- */
  function setTiles() {
    if (!map) return;
    const tone = document.documentElement.dataset.shift === 'day' ? 'Light' : 'Dark';
    if (tiles) map.removeLayer(tiles);
    const base = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_';
    tiles = L.layerGroup([
      L.tileLayer(`${base}${tone}_Gray_Base/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 16, attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors' }),
      L.tileLayer(`${base}${tone}_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 16 }),
    ]).addTo(map);
  }
  const markerIcon = (t) => L.divIcon({ className: '', html: `<div class="tk ${t.id === sel ? 'sel' : ''}" style="--c:${STATUS_COL[t.status]}">${TRUCK}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
  const tipText = (t) => `<b>${esc(drv(t).name)}</b> · ${t.id}<br>${esc(U.TRIP[t.status].l)}${t.speed ? `, ${t.speed} km/h` : ''}`;
  function syncMarkers() {
    if (!map) return;
    D.trips.forEach((t) => {
      if (t.status === 'delivered') { if (markers[t.id]) { map.removeLayer(markers[t.id]); delete markers[t.id]; } return; }
      let m = markers[t.id];
      if (!m) {
        m = markers[t.id] = L.marker(pos(t), { icon: markerIcon(t), riseOnHover: true, keyboard: true, title: `${drv(t).name}, ${t.id}` }).addTo(map);
        m.bindTooltip(tipText(t), { className: 'tkt', direction: 'top', offset: [0, -14] });
        m.on('click', () => select(t.id, true));
        m._st = t.status; m._sel = t.id === sel;
      } else {
        m.setLatLng(pos(t));
        if (m._st !== t.status || m._sel !== (t.id === sel)) { m.setIcon(markerIcon(t)); m._st = t.status; m._sel = t.id === sel; }
        m.setTooltipContent(tipText(t));
      }
      if (t.id === sel) m.setZIndexOffset(1000); else m.setZIndexOffset(0);
    });
  }
  function drawRoute() {
    if (!map) return;
    lines.forEach((l) => map.removeLayer(l)); lines = [];
    const t = D.trips.find((x) => x.id === sel);
    if (!t || t.status === 'delivered') return;
    const r = R(t), x = t.progress * total(r), p = pos(t);
    const done = r.coords.filter((_, i) => r.cum[i] <= x).concat([p]);
    const rest = [p].concat(r.coords.filter((_, i) => r.cum[i] > x));
    const col = accent();
    lines.push(L.polyline(rest, { color: col, weight: 3, opacity: 0.6, dashArray: '6 8', interactive: false }).addTo(map));
    lines.push(L.polyline(done, { color: col, weight: 4, opacity: 0.95, interactive: false }).addTo(map));
  }
  function fitAll() {
    if (!map) return;
    const pts = D.trips.filter((t) => t.status !== 'delivered').map(pos);
    if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.08), { animate: true });
  }
  function initMap() {
    const el = U.$('#map');
    if (!el) return;
    if (!window.L) { el.innerHTML = '<div class="empty" style="padding-top:200px">The live map needs an internet connection to load.</div>'; return; }
    map = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, maxZoom: 16 }).setView([-27.2, 25.5], 5);
    el.addEventListener('click', () => map && map.scrollWheelZoom.enable(), { once: true });
    setTiles();
    [['kp', 'Kempton Park depot and head office, TAPA Level A'], ['cpt', 'Airport City depot, Cape Town']].forEach(([k, label]) => {
      L.marker([D.PL[k][0], D.PL[k][1]], { icon: L.divIcon({ className: '', html: `<div class="depot">${WH}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] }), zIndexOffset: -500 }).addTo(map).bindTooltip(label, { className: 'tkt', direction: 'top', offset: [0, -12] });
    });
    syncMarkers();
    drawRoute();
    fitAll();
    setTimeout(() => map && map.invalidateSize(), 80);
  }

  /* ---------- selection & live updates ---------- */
  function select(id, fromMap) {
    sel = id;
    history.replaceState(null, '', '#/fleet/' + id);
    U.$$('#jobs .job').forEach((j) => j.setAttribute('aria-pressed', j.dataset.id === id));
    const det = U.$('#tripDetail'); if (det) { det.innerHTML = detailHtml(D.trips.find((t) => t.id === id)); U.icons(); }
    syncMarkers(); drawRoute();
    const t = D.trips.find((x) => x.id === id);
    if (map && t && t.status !== 'delivered') {
      const r = R(t);
      if (fromMap) map.panTo(pos(t)); else map.flyToBounds(L.latLngBounds(r.coords).pad(0.15), { duration: 0.8 });
    }
    if (!fromMap) { const j = U.$(`#jobs .job[data-id="${id}"]`); if (j) j.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }

  function pushFeed(f) {
    D.controlFeed.unshift(f);
    const ul = U.$('#ctrlFeed');
    if (ul) { ul.insertAdjacentHTML('afterbegin', feedItem(f, true)); while (ul.children.length > 10) ul.lastElementChild.remove(); U.icons(); }
  }

  const POD_NAMES = ['T. Mokoena', 'S. Naidoo', 'J. van Wyk', 'L. Dube', 'R. Pillay', 'K. Mabena', 'A. Peters'];
  function tick() {
    tickN++;
    D.trips.forEach((t) => {
      const r = R(t);
      const prevStatus = t.status;
      if (t.status === 'transit' || t.status === 'delayed') {
        const local = r.km < 120;
        const target = t.status === 'delayed' ? (Math.random() < 0.35 ? 0 : 14 + Math.random() * 22) : local ? 30 + Math.random() * 24 : 66 + Math.random() * 15;
        t.speed = Math.max(0, Math.round(t.speed + (target - t.speed) * 0.35));
        const before = t.progress;
        t.progress = Math.min(1, t.progress + (t.speed * SIM) / 3600 / r.km);
        t.driveMin += t.speed ? SIM / 60 : 0;
        t.fuel = Math.max(6, t.fuel - (t.speed ? 0.012 : 0));
        if (t.status === 'delayed') t.delayMin += SIM / 60 * 0.15;
        const bp = borderP(r);
        if (bp && !t.crossed && before < bp && t.progress >= bp) {
          t.progress = bp; t.status = 'border'; t.speed = 0; t.borderWait = 0; t.clearAt = 35 + Math.random() * 40;
          pushFeed({ t: Date.now(), lvl: 'warn', icon: 'flag', text: `${t.id} reached ${D.PL[r.border][2]}. Documents handed to the clearing agent.`, trip: t.id });
        }
        if (t.progress >= 1) { t.status = 'offloading'; t.speed = 0; t.offT = 0; pushFeed({ t: Date.now(), lvl: 'info', icon: 'map-pin', text: `${t.id} arrived at ${r.to}. ${drv(t).name} is offloading for ${S.custName(t.cust)}.`, trip: t.id }); }
      } else if (t.status === 'border') {
        t.borderWait += SIM / 60;
        if (!t.clearAt) t.clearAt = t.borderWait + 40;
        if (t.borderWait >= t.clearAt) { t.status = 'transit'; t.crossed = true; t.speed = 25; pushFeed({ t: Date.now(), lvl: 'good', icon: 'flag', text: `${t.id} cleared ${D.PL[r.border][2]} after ${fmt.dur(t.borderWait)}.`, trip: t.id }); }
      } else if (t.status === 'loading') {
        t.loadT = (t.loadT || 0) + 1;
        if (t.loadT > (t.fresh ? 12 : 25)) { t.status = 'transit'; t.departed = Date.now(); t.speed = 18; pushFeed({ t: Date.now(), lvl: 'info', icon: 'navigation', text: `${t.id} left ${r.from} with ${t.cargo.toLowerCase()}.`, trip: t.id }); }
      } else if (t.status === 'offloading') {
        t.offT = (t.offT || 0) + 1;
        if (t.offT > 30) {
          t.status = 'delivered'; t.doneAt = Date.now();
          const late = t.delayMin > 30;
          D.delivered.unshift({ wb: t.id, cust: S.custName(t.cust), place: r.to, t: Date.now(), by: POD_NAMES[Math.floor(Math.random() * POD_NAMES.length)], ontime: !late });
          pushFeed({ t: Date.now(), lvl: 'good', icon: 'package-check', text: `POD signed: ${S.custName(t.cust)}, ${r.to}. Copy emailed to the customer.`, trip: null });
          const pf = U.$('#podFeed'); if (pf) { pf.innerHTML = deliveredHtml(); U.icons(); }
        }
      }
      // update the list item in place
      const j = U.$(`#jobs .job[data-id="${t.id}"]`);
      if (j) {
        if (prevStatus !== t.status) { j.outerHTML = jobHtml(t); U.icons(); }
        else { const m = j.querySelector('.meter > i'); if (m) m.style.width = (t.progress * 100).toFixed(1) + '%'; const e = j.querySelector('[data-eta]'); if (e) e.textContent = etaText(t); }
      }
    });
    // random control-room chatter
    if (tickN % 17 === 0) {
      const moving = D.trips.filter((t) => t.status === 'transit');
      const t = moving[Math.floor(Math.random() * moving.length)];
      if (t) {
        const d = drv(t), r = R(t), passed = r.pts.filter((_, i) => r.cum[i] <= t.progress * total(r)).pop();
        const opts = [
          { lvl: 'info', icon: 'map-pin', text: `${t.id} passed ${D.PL[passed][2]} on the ${r.road}.` },
          { lvl: 'good', icon: 'video', text: `Camera check OK for ${d.name}: seatbelt on, no phone use.` },
          { lvl: 'info', icon: 'fuel', text: `Fuel stop logged for ${t.vehicle}, ${Math.round(260 + Math.random() * 300)} litres.` },
          { lvl: 'warn', icon: 'gauge', text: `Over speed: ${d.name} touched ${84 + Math.floor(Math.random() * 9)} km/h on the ${r.road}. Driver warned.` },
        ];
        pushFeed({ t: Date.now(), trip: t.id, ...opts[Math.floor(Math.random() * opts.length)] });
      }
    }
    syncMarkers();
    if (tickN % 3 === 0) drawRoute();
    // telemetry for the selected truck
    const t = D.trips.find((x) => x.id === sel);
    const det = U.$('#tripDetail');
    if (t && det) {
      const set = (k, v) => { const el = det.querySelector(`[data-tl="${k}"]`); if (el) el.textContent = v; };
      if (det.dataset.st && det.dataset.st !== t.status) { det.innerHTML = detailHtml(t); U.icons(); }
      det.dataset.st = t.status;
      set('speed', `${t.speed} km/h`); set('eta', t.status === 'delivered' ? fmt.time(t.doneAt) : fmt.time(eta(t))); set('late', lateText(t) || 'on plan');
      set('km', `${fmt.num(kmLeft(t))} km`); set('drive', fmt.dur(t.driveMin)); set('fuel', `${Math.round(t.fuel)}%`);
    }
  }

  function mount() {
    initMap();
    const det = U.$('#tripDetail'); const t = D.trips.find((x) => x.id === sel); if (det && t) det.dataset.st = t.status;
    clearInterval(timer);
    timer = setInterval(tick, 1000);
  }
  function unmount() {
    clearInterval(timer); timer = null;
    if (map) { map.remove(); map = null; }
    markers = {}; lines = []; tiles = null;
  }
  function refresh() {
    const j = U.$('#jobs'); if (j) { j.innerHTML = listHtml(); U.icons(); }
    syncMarkers();
  }

  BW.act['trip'] = (ds) => {
    if (!U.$('#jobs')) { location.hash = '#/fleet/' + ds.id; return; }
    const t = D.trips.find((x) => x.id === ds.id);
    if (t && !FF[filter](t)) { filter = 'all'; U.$$('[data-act="fl-filter"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === 'all')); refresh(); }
    select(ds.id, false);
  };
  BW.act['fl-filter'] = (ds) => { filter = ds.f; U.$$('[data-act="fl-filter"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === filter)); refresh(); };
  BW.act['fl-fit'] = () => fitAll();
  BW.act['share-eta'] = (ds) => { const t = D.trips.find((x) => x.id === ds.id); const c = D.CUST[t.cust]; U.toast(`Live tracking link and ETA ${fmt.time(eta(t))} sent to ${c.contacts[0].name} (demo)`); };
  BW.act['incident'] = (ds) => U.form({
    title: 'Log an incident', sub: `${ds.id}. The control room and the fleet manager are notified.`, icon: 'siren', submit: 'Log incident',
    fields: [
      { k: 'type', label: 'Type', type: 'select', value: 'Breakdown', options: ['Breakdown', 'Accident', 'Hijack attempt or security', 'Cargo damage', 'Driver unwell', 'Road closure'] },
      { k: 'sev', label: 'Severity', type: 'select', value: 'Medium', options: ['Low', 'Medium', 'High'] },
      { k: 'notes', label: 'What happened?', type: 'textarea', full: true, required: true },
    ],
    onSubmit: (v) => { pushFeed({ t: Date.now(), lvl: v.sev === 'Low' ? 'warn' : 'bad', icon: 'siren', text: `${v.type} logged on ${ds.id}: ${v.notes}`, trip: ds.id }); U.toast('Incident logged. Control room is on it.'); },
  });

  BW.views.fleet = { title: 'Fleet', render, mount, unmount, refresh, onTheme: () => { setTiles(); drawRoute(); } };
})();
