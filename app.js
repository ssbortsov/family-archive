{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P = Object.fromEntries(PEOPLE.map(p => [p.id, p])), byN = Object.fromEntries(PEOPLE.filter(p => p.n).map(p => [p.n, p]));
const D = Object.fromEntries(DOCS.map(d => [d.id, d])), PL = Object.fromEntries(PLACES.map(p => [p.id, p]));
let SCANS = [], db = null, assets = null, view = 'tree';
const modes = {tree: 'fan', docs: 'gal', time: 'fam', map: 'vya'};
const STAT = {src:'Есть источник', say:'Со слов родных', hyp:'Вероятно, но не доказано', gap:'Почти ничего не известно'};
const PIC = '<svg class="ic pic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 3 3 3-3 5 5"/></svg>';
const hasScan = d => d.scan ? `<span class="hs" title="Есть скан документа">${PIC}Скан</span>` : '';
const X = '<svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ini = p => p.name.replace(/[^А-ЯЁ]/g, '').slice(0, 2);
const portrait = id => SCANS.find(s => s.kind === 'portrait' && s.person === id && s.img);
const av = p => { const s = portrait(p.id); return `<span class="av" style="background:var(--${p.b === 'me' ? 'soft' : p.b})">${s ? `<img src="/_blob/${esc(s.asset)}" alt="">` : ini(p)}</span>`; };
const chip = id => P[id] ? `<button class="chip" data-p="${id}">${av(P[id])}${esc(P[id].short)}</button>` : '';

/* ---------- сцена: сдвиг и масштаб ---------- */
function stage(el, on) {
  const pts = new Map(); let moved = 0, last = null;
  el.addEventListener('pointerdown', e => { if (e.button) return; pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; last = null; });
  addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const o = pts.get(e.pointerId), n = [e.clientX, e.clientY];
    if (pts.size === 1) { moved += Math.hypot(n[0] - o[0], n[1] - o[1]); if (moved > 5) { el.classList.add('drag'); on.pan(n[0] - o[0], n[1] - o[1]); } }
    pts.set(e.pointerId, n);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; if (last) on.zoom(d / last, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); last = d; }
  });
  const up = e => { pts.delete(e.pointerId); last = null; if (!pts.size) setTimeout(() => el.classList.remove('drag')); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  el.addEventListener('click', e => { if (moved > 5) { e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);
  el.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || !e.deltaX || Math.abs(e.deltaY) > Math.abs(e.deltaX)) on.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); else on.pan(-e.deltaX, 0); }, {passive: false});
}

/* ---------- древо ---------- */
const T = {x: 0, y: 0, k: 1, base: 1}, tw = $('#tw');
const putT = () => { tw.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.k})`; $('#zv').textContent = Math.round(T.k * 100) + '%'; if (modes.tree === 'fan') fanText(); };
let lastK = 0;
function fanText() {
  if (T.k === lastK && tw.dataset.k) return; lastK = T.k; tw.dataset.k = 1;
  const CAP = innerWidth < 760 ? 19 : 22, h = $('#hint'); if (h) h.style.opacity = T.k > 1.15 ? 0 : 1;
  for (const e of tw.querySelectorAll('#fan [data-fs]')) {
    const fs = +e.dataset.fs, k = Math.min(1, CAP / (fs * T.k));
    if (e.dataset.tr) e.setAttribute('transform', k < 1 ? `${e.dataset.tr} scale(${k.toFixed(4)})` : e.dataset.tr);
    else { e.setAttribute('font-size', (fs * k).toFixed(2)); const pa = document.getElementById(e.dataset.arc); if (pa) { const rr = +e.dataset.mid + +e.dataset.off * k, a = +e.dataset.a, b = +e.dataset.b, pt = t => `${(rr * Math.cos(t)).toFixed(2)} ${(rr * Math.sin(t)).toFixed(2)}`; pa.setAttribute('d', `M${pt(a)}A${rr} ${rr} 0 0 1 ${pt(b)}`); } }
    if (e.dataset.m) e.style.opacity = Math.min(1, Math.max(0, (T.k - +e.dataset.m) / (+e.dataset.m * .25)));
  }
}
const zoomT = (f, x, y) => { const k = Math.min(modes.tree === 'fan' ? 16 : 4, Math.max(.2, T.k * f)); T.x = x - (x - T.x) * k / T.k; T.y = y - (y - T.y) * k / T.k; T.k = k; putT(); };
stage($('#tree'), {pan: (x, y) => { T.x += x; T.y += y; putT(); }, zoom: zoomT});
const R = [96, 214, 332, 464, 590, 712, 792, 864, 930, 990], GMAX = 9, FS = [0, 0, 0, 0, 15, 12.5, 8.5, 5.6, 3.6, 2.4];
const col = n => n < 4 ? null : ['igor', 'rimma', 'leb', 'kry'][(n >> (Math.floor(Math.log2(n)) - 2)) - 4];
const genOf = n => byN[n] ? byN[n].gen : (n % 2 ? 'матери ' : 'отца ') + genOf(n >> 1);
const slot = n => (n % 2 ? 'Мать ' : 'Отец ') + genOf(n >> 1);
function fan() {
  delete tw.dataset.k;
  const at = (r, a) => [r * Math.cos(a), r * Math.sin(a)].map(v => v.toFixed(2)).join(' ');
  let s = '', defs = '';
  for (let g = GMAX; g > 0; g--) for (let i = 0; i < 2 ** g; i++) {
    const n = 2 ** g + i, p = byN[n], deep = g > 5;
    if (deep && !p && g > 6) { const w = Math.PI / 2 ** g, a = Math.PI + w * i, b = a + w, r0 = R[g - 1], r1 = R[g]; s += `<path class="bg" d="M${at(r0, a)}L${at(r1, a)}A${r1} ${r1} 0 0 1 ${at(r1, b)}L${at(r0, b)}A${r0} ${r0} 0 0 0 ${at(r0, a)}Z" fill="color-mix(in oklab,var(--${col(n)}) 14%,var(--bg))" stroke-width="${g > 7 ? .35 : .6}"/>`; continue; }
    const w = Math.PI / 2 ** g, a = Math.PI + w * i, b = a + w, r0 = R[g - 1], r1 = R[g];
    const c = g === 1 ? (i ? 'color-mix(in oklab,var(--leb),var(--kry))' : 'color-mix(in oklab,var(--igor),var(--rimma))') : `var(--${col(n)})`;
    const dim = !p ? (deep ? 16 : 26) : p.st === 'gap' ? 60 : p.st === 'hyp' && deep ? 78 : 100;
    const d = `M${at(r0, a)}L${at(r1, a)}A${r1} ${r1} 0 0 1 ${at(r1, b)}L${at(r0, b)}A${r0} ${r0} 0 0 0 ${at(r0, a)}Z`;
    let t = '';
    const arc = (r, id) => defs += `<path id="${id}" d="M${at(r, a)}A${r} ${r} 0 0 1 ${at(r, b)}"/>`;
    const line = (txt, r, size, cl = '') => { const id = `a${n}-${r}`, mid = (r0 + r1) / 2; arc(r, id); return `<text ${cl ? `class="${cl}"` : ''} data-fs="${size}" data-arc="${id}" data-mid="${mid}" data-off="${r - mid}" data-a="${a}" data-b="${b}" font-size="${size}" text-anchor="middle"><textPath href="#${id}" startOffset="50%">${esc(txt)}</textPath></text>`; };
    if (g < 4) {
      if (p) { const [f, ...rest] = p.short.split(' '), m = (r0 + r1) / 2, z = [0, 25, 20, 18][g]; const sub = p.years || ''; t = rest.length ? line(f, m + (sub ? 20 : 8), z) + line(rest.join(' '), m - z + (sub ? 16 : 4), z * .86) : line(f, m + (sub ? 6 : -4), z); if (sub) t += line(sub, m - (rest.length ? 34 : 20), 14, 's'); }
      else t = line('?', (r0 + r1) / 2 - 6, 22, 's');
    } else {
      const m = (a + b) / 2, left = m < Math.PI * 1.5, deg = m * 180 / Math.PI + (left ? 180 : 0);
      const ls = p ? (deep ? [p.short, ...(p.years ? [p.years] : [])] : p.short.split(' ')) : deep ? [] : ['?'];
      const fs = g === 4 && !p ? 17 : g === 5 && !p ? 13 : FS[g], lh = fs * 1.18, mz = g < 5 ? 0 : (g === 5 ? 6 : 7.5) / fs;
      t = ls.length ? `<text ${p ? '' : 'class="s"'} ${mz ? `data-m="${mz.toFixed(2)}"` : ''} data-fs="${fs}" data-tr="translate(${at((r0 + r1) / 2, m)}) rotate(${deg.toFixed(2)})" font-size="${fs}" text-anchor="middle" dominant-baseline="central" transform="translate(${at((r0 + r1) / 2, m)}) rotate(${deg.toFixed(2)})">${ls.map((q, j) => `<tspan ${deep && j ? 'class="s"' : ''} x="0" y="${(j - (ls.length - 1) / 2) * lh}">${esc(q)}</tspan>`).join('')}</text>` : '';
    }
    const name = p ? p.name + ', ' + p.rel : slot(n) + ', неизвестно';
    s += `<g class="seg" ${deep && !p ? '' : 'tabindex="0" '}role="button" aria-label="${esc(name)}" ${p ? `data-p="${p.id}"` : `data-n="${n}"`}><path d="${d}" fill="color-mix(in oklab,${c} ${dim}%,var(--bg))" ${deep ? `stroke-width="${g > 7 ? .5 : g > 6 ? .9 : 1.5}"` : ''}/>${t}<title>${esc(name)}</title></g>`;
  }
  const f = portrait('sergey');
  tw.innerHTML = `<svg id="fan" width="2000" height="1116" viewBox="-1000 -1000 2000 1116" style="display:block"><defs>${defs}<clipPath id="cc"><circle r="44" cy="-34"/></clipPath></defs>${s}
  <g class="seg" tabindex="0" role="button" aria-label="Сергей Борцов" data-p="sergey"><circle r="44" cy="-34" fill="var(--ink)"/>${f ? `<image href="/_blob/${esc(f.asset)}" x="-44" y="-78" width="88" height="88" preserveAspectRatio="xMidYMid slice" clip-path="url(#cc)"/>` : `<text y="-25" text-anchor="middle" font-size="27" style="fill:var(--bg)">СБ</text>`}<text y="38" text-anchor="middle" font-size="20">Сергей</text><text class="s" y="58" text-anchor="middle" font-size="14">1990</text></g>
  <g class="seg" tabindex="0" role="button" aria-label="Кира Борцова, сестра" data-p="kira"><rect x="62" y="16" width="120" height="50" rx="12" fill="var(--soft)"/><text x="122" y="38" text-anchor="middle" font-size="18">Кира</text><text class="s" x="122" y="56" text-anchor="middle" font-size="14">сестра, 2004</text></g>
  <g class="seg" tabindex="0" role="button" aria-label="Показать всю родню на схеме" data-scheme="1"><rect x="-222" y="16" width="160" height="50" rx="12" fill="var(--soft)"/><text x="-142" y="38" text-anchor="middle" font-size="16">Вся родня</text><text class="s" x="-142" y="56" text-anchor="middle" font-size="14">братья, сёстры, дяди</text></g></svg>`;
}
function scheme() {
  const c = id => [P[id].x + 90, P[id].y + 48]; let l = '';
  for (const e of EDGES) {
    const a = c(e.p[0]), two = e.p[1] && c(e.p[1]), sx = two ? (a[0] + two[0]) / 2 : a[0], sy = two ? a[1] : a[1] + 48;
    if (two) l += `<path d="M${a[0]} ${a[1]}H${two[0]}"/>`; if (!e.c.length) continue;
    const ky = P[e.c[0]].y - 48;
    for (const k of e.c) { const q = c(k); l += `<path ${e.dash ? 'stroke-dasharray="6 6"' : ''} d="M${sx} ${sy}V${ky}H${q[0]}V${P[k].y}"/>`; }
  }
  tw.innerHTML = `<div style="position:relative;width:2620px;height:1952px"><svg width="2620" height="1952" style="position:absolute;inset:0" fill="none" stroke="var(--mut)" stroke-width="1.6" aria-hidden="true">${l}</svg>${PEOPLE.filter(p => p.x).map(p => `<button class="pc ${p.b === 'me' ? 'me' : ''} ${p.st === 'gap' || p.st === 'hyp' ? 'gap' : ''}" style="left:${p.x}px;top:${p.y}px;background:var(--${p.b})" data-p="${p.id}">${esc(p.short)}<small>${esc(p.years && p.years.length < 11 ? p.years : p.rel)}</small></button>`).join('')}</div>`;
}
function fitT() {
  const f = modes.tree === 'fan', w = innerWidth, h = innerHeight, small = w < 760, top = small ? 175 : 76, bot = small ? 130 : 84;
  const xs = PEOPLE.filter(p => p.x), X0 = f ? 0 : Math.min(...xs.map(p => p.x)), Y0 = f ? 0 : Math.min(...xs.map(p => p.y)), W = f ? 2000 : Math.max(...xs.map(p => p.x)) + 180 - X0, H = f ? 1100 : Math.max(...xs.map(p => p.y)) + 96 - Y0; let k = Math.min((w - 24) / W, (h - top - bot) / H, 1.4);
  if (small) k = Math.max(k, f ? .6 : .66); else if (!f) k = Math.max(k, Math.min(.72, (w - 24) / W));
  T.k = k; T.x = small && !f ? w / 2 - 1265 * k : (w - W * k) / 2; T.y = small && !f ? h - bot - 20 - H * k : !f && H * k > h - top - bot ? h - bot - H * k : top + Math.max(0, (h - top - bot - H * k) / 2); T.x -= small && !f ? 0 : X0 * T.k; T.y -= Y0 * T.k; putT();
}
function drawTree() { $('#elder').hidden = modes.tree === 'fan'; $('#hint').hidden = modes.tree !== 'fan' && innerWidth < 760; $('#hint').style.display = modes.tree === 'fan' ? '' : 'none'; modes.tree === 'fan' ? fan() : scheme(); }
function focusP(id) {
  const p = P[id]; closePanel(); go('tree'); modes.tree = 'sch'; bars(); drawTree(); if (!p.x) return fitT();
  T.k = Math.max(.9, Math.min(1.2, innerWidth / 900)); T.x = innerWidth / 2 - (p.x + 90) * T.k; T.y = innerHeight * (id === 'savva' ? .24 : .5) - (p.y + 48) * T.k; putT();
  const b = $(`.pc[data-p="${id}"]`); b.style.boxShadow = '0 0 0 4px var(--acc)'; b.focus({preventScroll: true});
}

/* ---------- документы ---------- */
const docCard = d => d.t === 'want'
  ? `<button class="doc want" data-d="${d.id}"><small>Ждём скан</small><b>${esc(d.title)}</b><i>${assets ? 'Загрузить' : 'Где искать'}</i></button>`
  : `<button class="doc ${d.t}${d.scan ? ' sc' : ''}" data-d="${d.id}">${hasScan(d)}<time>${esc(d.date)}</time><q>${esc(d.q)}</q><b>${esc(d.title)}</b><small>${esc(d.kind)}</small></button>`;
const scanCard = s => `<button class="doc scan" data-s="${esc(s.id)}">${s.img ? `<img src="/_blob/${esc(s.asset)}" alt="" loading="lazy">` : ''}<div><b>${esc(s.title)}</b><small>${esc([s.date, P[s.person]?.short].filter(Boolean).join(', ') || (s.img ? '' : 'PDF'))}</small></div></button>`;
const openWant = () => DOCS.filter(d => d.t === 'want' && !SCANS.some(s => s.want === d.id));
const listAll = () => [...SCANS.map(s => ({s})), ...DOCS.filter(d => d.t !== 'want').map(d => ({d})), ...openWant().map(d => ({d}))];
function drawDocs() {
  const n = DOCS.filter(d => d.t !== 'want').length;
  const head = `<div class="lead"><h1>Документы</h1><p>${n} выписок из переписей, донесений и публикаций${SCANS.length ? `, загружено сканов: ${SCANS.length}` : ''}. У ${DOCS.filter(d => d.scan).length} из них есть снимок оригинала, они помечены значком ${PIC.replace('class="ic pic"','class="ic pic inl"')}. Текст старых записей приведён по расшифровкам; пунктиром отмечено то, что ещё нужно найти.</p></div>`;
  const body = modes.docs === 'gal'
    ? `<div class="grid">${SCANS.map(scanCard).join('')}${[...DOCS.filter(d => d.t === 'war'), ...openWant(), ...DOCS.filter(d => d.t === 'say' || d.t === 'web'), ...DOCS.filter(d => d.t === 'old')].map(docCard).join('')}</div>`
    : `<div class="idx">${listAll().map(o => o.s ? `<button data-s="${esc(o.s.id)}"><span>${esc(o.s.date || 'без даты')}</span><b>${esc(o.s.title)}</b><span>Скан</span></button>` : `<button data-d="${o.d.id}"><span>${esc(o.d.date || 'не найден')}</span><b>${esc(o.d.title)}</b><span>${o.d.scan ? PIC : ''}${esc(o.d.kind || 'Ждём скан')}</span></button>`).join('')}</div>`;
  $('#docs').innerHTML = `<div class="wrap">${head}${body}</div>`;
}

/* ---------- просмотр ---------- */
const V = $('#viewer'); let cur = 0, back = null;
function openDoc(kind, id) {
  const all = listAll(); cur = Math.max(0, all.findIndex(o => kind === 's' ? o.s?.id === id : o.d?.id === id)); back = back || document.activeElement; showDoc();
}
function showDoc() {
  const all = listAll(), {d, s} = all[cur]; let pic, side;
  const top = `<div id="cnt">${cur + 1} из ${all.length}</div><div class="top"><button data-close aria-label="Закрыть">${X}</button></div>`;
  if (s) {
    pic = s.img ? `<img src="/_blob/${esc(s.asset)}" alt="${esc(s.title)}">` : `<a class="btn" href="/_blob/${esc(s.asset)}" target="_blank" rel="noopener">Открыть PDF</a>`;
    side = `<p>${esc(s.date || 'Без даты')}</p><h2>${esc(s.title)}</h2><p style="white-space:pre-line">${esc(s.note)}</p>${P[s.person] ? `<h3>Кто здесь</h3><div class="chips">${chip(s.person)}</div>` : ''}${assets && db ? `<div class="row"><button class="btn l" data-del="${esc(s.id)}">Удалить из архива</button></div>` : ''}`;
  } else {
    pic = d.t === 'want' ? `<div class="paper" style="background:none;color:#eef2ec;border:2px dashed #7d897f;box-shadow:none;text-align:center"><q>${esc(d.title)}</q><small>Скана пока нет</small></div>`
      : d.scan ? `<figure class="scan"><a href="scans/${esc(d.scan)}" target="_blank" rel="noopener" title="Открыть в полном размере"><img src="scans/${esc(d.scan)}" alt="${esc(d.title)}" loading="lazy"></a><figcaption>${esc(d.scanOf || 'Снимок источника')}</figcaption></figure>`
      : `<div class="paper ${d.t}"><time>${esc(d.date)}</time><q>${esc(d.q)}</q><small>${esc(d.arch)}</small></div>`;
    side = `<p>${esc(d.kind || 'Нужно найти')}</p><h2>${esc(d.title)}</h2>${d.scan ? `<blockquote class="cite">${esc(d.q)}<cite>${esc(d.arch)}</cite></blockquote>` : ''}<p>${esc(d.note)}</p>${d.st ? `<span class="st ${d.st}">${STAT[d.st]}</span>` : ''}${d.people?.length ? `<h3>Кто связан</h3><div class="chips">${d.people.map(chip).join('')}</div>` : ''}${d.place ? `<h3>Где</h3><div class="chips"><button class="chip d" data-pl="${d.place}">${esc(PL[d.place].name)}</button></div>` : ''}<div class="row">${d.url ? `<a class="btn" href="${d.url}" target="_blank" rel="noopener">Открыть источник</a>` : ''}${assets ? `<button class="btn ${d.url ? 'l' : ''}" data-up="${d.id}">Приложить скан</button>` : ''}</div>`;
  }
  V.innerHTML = `${top}<div class="pic">${pic}<button class="ar p" data-st="-1" aria-label="Предыдущий"><svg class="ic" viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button><button class="ar n" data-st="1" aria-label="Следующий"><svg class="ic" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button></div><aside>${side}</aside>`;
  V.hidden = false; V.scrollTop = 0; $('[data-close]', V).focus();
}
const closeDoc = () => { V.hidden = true; back?.isConnected && back.focus({preventScroll: true}); back = null; };
const step = n => { cur = (cur + n + listAll().length) % listAll().length; showDoc(); };

/* ---------- хроника ---------- */
function drawTime() {
  const f = modes.time, ev = EVENTS.filter(e => f === 'all' || e.line === f); let prev = 0;
  $('#time').innerHTML = `<div class="lead" style="max-width:860px;margin-inline:auto"><h1>${f === 'old' ? 'Борцовы на Вятке' : f === 'all' ? 'С 1592 года' : 'Хроника семьи'}</h1><p>${f === 'fam' ? 'События, которые относятся к родным Сергея и Киры.' : 'Однофамильцы из вятских переписей. Родство с семьёй не доказано: это пустые кружки.'}</p></div>` + ev.map(e => {
    const gap = prev && e.y - prev > 60 ? `<div class="jump">${Math.round(e.y - prev)} лет без найденных записей</div>` : ''; prev = e.y;
    return `${gap}<article class="ev ${e.line} ${e.date.length > 6 ? 'long' : ''}"><time>${esc(e.date)}</time><i></i><div><h3>${esc(e.title)}</h3><p>${esc(e.text)}</p><div class="chips">${(e.people || []).map(chip).join('')}${e.doc ? `<button class="chip d" data-d="${e.doc}">${D[e.doc]?.scan ? PIC + 'Скан' : 'Документ'}</button>` : ''}</div></div></article>`;
  }).join('');
}

/* ---------- карта ---------- */
let geo = null; const M = {x: 0, y: 0, k: 900}, cv = $('#map canvas'), cx = cv.getContext('2d');
const mer = (lo, la) => [(lo + 180) / 360, (1 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / Math.PI) / 2];
fetch('geo.json').then(r => r.json()).then(g => { geo = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map(l => l.map(p => mer(...p)))])); if (view === 'map') drawMap(); }).catch(() => {});
let raf = 0; const askMap = () => raf ||= requestAnimationFrame(() => { raf = 0; drawMap(); });
function drawMap() {
  const w = innerWidth, h = innerHeight, r = Math.min(2, devicePixelRatio || 1), cs = getComputedStyle(document.body), probe = v => { const e = document.createElement('i'); e.style.color = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
  if (cv.width !== w * r || cv.height !== h * r) { cv.width = w * r; cv.height = h * r; }
  cx.setTransform(r, 0, 0, r, 0, 0); const C = drawMap.c ||= {}; const key = cs.backgroundColor; if (C.key !== key) Object.assign(C, {key, water: probe('--water'), land: probe('--land'), line: probe('--line')});
  cx.fillStyle = C.water; cx.fillRect(0, 0, w, h); const X0 = p => (p[0] - M.x) * M.k + w / 2, Y0 = p => (p[1] - M.y) * M.k + h / 2;
  const path = (l, close) => { cx.moveTo(X0(l[0]), Y0(l[0])); for (let i = 1; i < l.length; i++) cx.lineTo(X0(l[i]), Y0(l[i])); if (close) cx.closePath(); };
  if (geo) {
    cx.lineJoin = 'round'; cx.beginPath(); geo.land.forEach(l => path(l, 1)); cx.fillStyle = C.land; cx.fill('evenodd');
    cx.beginPath(); geo.lakes.forEach(l => path(l, 1)); cx.fillStyle = C.water; cx.fill();
    cx.beginPath(); geo.borders.forEach(l => path(l)); cx.strokeStyle = C.line; cx.lineWidth = 1.2; cx.stroke();
    cx.beginPath(); geo.rivers.forEach(l => path(l)); cx.strokeStyle = C.water; cx.lineWidth = Math.min(5, Math.max(1.2, M.k / 9000)); cx.stroke();
  }
  const used = [];
  [...PLACES].sort((a, b) => a.pr - b.pr).forEach(p => { const e = $(`[data-pl="${p.id}"]`, $('#pins')), q = mer(p.lon, p.lat), x = X0(q), y = Y0(q); e.style.left = x + 'px'; e.style.top = y + 'px'; const hw = p.name.length * 4.3, bx = [x - hw, y - 13, x + hw, y + 34]; const hit = used.some(u => bx[0] < u[2] && bx[2] > u[0] && bx[1] < u[3] && bx[3] > u[1]); e.classList.toggle('nol', hit); if (!hit) used.push(bx); });
  
}
$('#pins').innerHTML = PLACES.map(p => `<button class="pin ${p.st === 'hyp' ? 'hyp' : ''}" data-pl="${p.id}" aria-label="${esc(p.name)}"><i>${p.people.length || ''}</i><b>${esc(p.name)}</b></button>`).join('');
const zoomM = (f, x, y) => { const k = Math.min(6e5, Math.max(1100, innerWidth / .36, innerHeight / .33, M.k * f)), w = innerWidth / 2, h = innerHeight / 2; M.x += (x - w) / M.k - (x - w) / k; M.y += (y - h) / M.k - (y - h) / k; M.k = k; askMap(); };
stage($('#map'), {pan: (x, y) => { M.x -= x / M.k; M.y -= y / M.k; askMap(); }, zoom: zoomM});
function fitM() { const b = (modes.map === 'vya' ? ['ushak', 'uni', 'holunica', 'orlov', 'svecha', 'kirov'] : PLACES.map(p => p.id)).map(i => mer(PL[i].lon, PL[i].lat)), xs = b.map(p => p[0]), ys = b.map(p => p[1]), s = innerWidth < 760; M.x = (Math.min(...xs) + Math.max(...xs)) / 2; M.y = (Math.min(...ys) + Math.max(...ys)) / 2; M.k = Math.min((innerWidth - (s ? 90 : 260)) / (Math.max(...xs) - Math.min(...xs)), (innerHeight - 300) / (Math.max(...ys) - Math.min(...ys))); askMap(); }

/* ---------- история ---------- */
const cols = () => `<div class="cols">${VILLAGE.map(([y, n]) => `<div><b>${n}</b><i style="height:${n / 191 * 112}px"></i><span>${y}</span></div>`).join('')}</div>`;
function drawStory() {
  let k = 0; const ref = id => `<sup><button data-d="${id}" aria-label="Источник: ${esc(D[id].title)}">${++k}</button></sup>`;
  $('#story').innerHTML = `<article class="story"><h1>Борцовы</h1><p class="sub">Что удалось узнать к концу 2026 года и чего мы ещё не знаем</p>
<section><p class="yr">1592–1706</p><h2>Луг за два алтына</h2>
<p>Первым на Вятке записан Митка Петров сын Борцов. На рубеже XVI и XVII веков он вместе с соседом косил Подборный луг в Орловском уезде: двенадцать копён сена, два алтына оброка в год.${ref('d-1592')}</p>
<p>В 1615 году на речке Мостовице стоит двор Микитки Борцова.${ref('d-1615')} Через тринадцать лет писец находит его пустым: хозяин «сшол безвестно».${ref('d-1629')} Но фамилия не пропала. В 1646 году рядом есть починок Онтонка Борцова, а в нём братья, жёны, сын и племянник.${ref('d-1646')} Дальше переписи ведут эту семью отца за сыном до 1706 года.${ref('d-1706')}</p>
<p>Рядом жил Баженко Борцов: он с товарищами держал на оброке водяную колотовку, маленькую мельницу.${ref('d-1622')} Его сын Федосий позже окажется в одном дворе с Антоном. Самому Антону в 1629–1631 годах выделили землю под пашню, восьмую часть надела, расчищать с нуля.${ref('d-1630')} Через пятнадцать лет это место зовут починком Онтонка Борцова.</p>
<p>Фамилия расходится по уезду: в 1671 году в другом дворе живут Лучка и Микитка Борцовы,${ref('d-1671l')} а двор Терешки стоит пустым – хозяина взяли в стрельцы.${ref('d-1671t')}</p>
<p>На рубеже веков гнездо пустеет. Парфён умирает около 1701 года, а сыновья его, Фёдор и Марк, ушли с места ещё в 1696–1697 годах, «бежали безвестно».${ref('d-1710')} Марк в 1705 году перебрался в Устюжский уезд.${ref('d-1705')} Фёдор к 1706 году живёт в соседнем починке.${ref('d-1706')}</p>
<figure class="fig"><div class="chain">${[['Никита', 'возможно, 1615'], ['Антон', '1646, 1671'], ['Парфён', 'род. около 1636'], ['Фёдор', '1678, 1706'], ['Пётр', '1706'], ['Василий', 'род. около 1704']].map(c => `<div><b>${c[0]}</b>${c[1]}</div>`).join('')}</div><figcaption>Шесть поколений орловских Борцовых. Связь с нашей семьёй пока не найдена</figcaption></figure></section>
<section><p class="yr">1763–1838</p><h2>Над Талым Ключом</h2>
<p>История нашей семьи начинается в лесу. В 1760-х годах на речке Святице расчистили новый починок. В нём жили шесть мужчин и пять женщин, и среди них Исаак, сын Саввы Борцова. Жену он взял из соседней деревни Верхосвятицкой.${ref('d-1763')} Через двадцать лет он всё ещё здесь.${ref('d-r1784')}</p>
<p>У Исаака был сын Аристарх, а у Аристарха в марте 1815 года родился Георгий. В тот же день в том же доме появился на свет ещё один Георгий, внук Аристархова брата Варфоломея.${ref('d-r1815')}</p>
<p>Починок потом стали называть Борцами. Но к 1838 году Георгий Аристархович жил уже в другом месте, в 12 километрах к северо-востоку.${ref('d-r1838')}</p>
<figure class="fig"><div class="chain" style="grid-template-columns:repeat(auto-fit,minmax(104px,1fr))">${[['Савва', 'отец Исаака'], ['Исаак', '1763, 1784'], ['Аристарх', '≈1779–1846'], ['Георгий', 'род. 1815'], ['Пётр', '≈1836–1905'], ['Дмитрий', 'род. 1868'], ['Алексей', 'род. 1897'], ['Игорь', 'дед'], ['Сергей', 'род. 1962'], ['Сергей', 'род. 1990']].map(c => `<div><b>${c[0]}</b>${c[1]}</div>`).join('')}</div><figcaption>Десять поколений от отца к сыну. Слабое звено: прямой записи, что Пётр – сын этого Георгия, пока нет</figcaption></figure></section>
<section><p class="yr">1838–1969</p><h2>Борцы у Пышкета</h2>
<p>Новая деревня стояла у двух ключей, Ушаковского и Борцовского. По бумагам это был починок Ушаковский, а в жизни – снова Борцы. В 1891 году здесь жили 26 семей, и восемь из них были Борцовыми.${ref('d-1891b')}</p>
<p>Аристарх умер здесь в 1846 году.${ref('d-s1846')} Его внук Пётр в 18 лет женился на Гликерии. Она выросла в том же починке, в чужой семье: в книге её называют воспитанницей крестьянина Бельтюкова.${ref('d-m1854')} В 1868 году у них родился Дмитрий.${ref('d-r1868')} Он тоже женился в 18 лет, на Анастасии Лапиной из починка Красноярского.${ref('d-m1887')}</p>
<p>3 октября 1897 года у Дмитрия и Анастасии родился Алексей, наш прадед.${ref('d-r1897')} Летом 1918 года он привёл в Борцы жену, семнадцатилетнюю Анну Чиркову. В записи о браке назван её отец, Авраамий: это та самая Анна Абрамовна, о которой помнят в семье.${ref('d-m1918')} Через год родился Андриан.${ref('d-born')}</p>
<figure class="fig">${cols()}<figcaption>Жителей в Борцах по переписям и спискам. В 1969 году деревню исключили из учёта</figcaption></figure>
<p>Борцовых на Вятке было много. Между орловским гнездом и Талым Ключом – полтораста вёрст и полвека молчания: последняя запись об орловских Борцовых относится к 1710 году, первая о наших – к 1763-му. Соблазнительно связать уход сыновей Парфёна с появлением Саввы в Слободском уезде, но доказательств нет. Ответ может быть в листах третьей ревизии.${ref('w-rev3')}</p>
<figure class="fig"><div class="bars">${NESTS.map(([a, n]) => `<div><span>${a}</span><i style="width:${n / 32 * 100}%">${n}</i></div>`).join('')}</div><figcaption>Семьи Борцовых в 1891 году, по нынешним районам. Наши – юкаменские</figcaption></figure></section>
<section><p class="yr">1942–1945</p><h2>Старшина батареи</h2>
<p>В феврале 1942 года Алексея Дмитриевича забрали в армию: ему шёл сорок пятый год. Призвал его Унинский военкомат, так что к началу войны семья, похоже, уже жила в Унях. С мая он на фронте, сначала на Западном, потом на 1-м Белорусском.</p>
<p>Он был старшиной батареи в тяжёлой артиллерии, то есть отвечал за людей и за то, чтобы они были накормлены. В конце апреля 1945 года, в пригородах Берлина, он под огнём привозил еду к орудиям и сам вставал в расчёт. 2 мая, в день падения города, его наградили медалью «За отвагу».${ref('d-berlin')} За всю войну он не был ранен.</p></section>
<section><p class="yr">Начало XX века</p><h2>Девять детей Анны Абрамовны</h2>
<p>У Алексея Дмитриевича и Анны Абрамовны родилось девять детей. Выросли четверо: Андриан, Николай, Игорь и Валентина.${ref('d-family')} Имена остальных пяти в семье, может быть, ещё кто-то помнит.</p>
<p>Дальше их дороги разошлись. Андриан, которого дома звали дядей Андреем, уехал в Москву; у него росли Галина, Наталья и Пётр. Николай пропал в Ленинграде. Игорь остался на Вятке. Валентина вышла за врача Валерия Бусыгина и уехала с ним в Павлодар.</p>
<div class="chips" style="justify-content:center;margin-top:24px">${['andrian', 'nikolay', 'igor', 'valentina'].map(chip).join('')}</div></section>
<section><p class="yr">1919–2006</p><h2>Блюда для Кремля</h2>
<p>Старший, Андриан, ушёл в армию в 1939 году и служил в авиации на Дальнем Востоке. В войну с Японией он заведовал чертёжным бюро и, как пишет начальство, отлично оформлял документы.${ref('d-draft')} Потом стал художником в Москве. Он расписывал сервизы и большие керамические блюда. Часть заказов приходила из Кремля: такие вещи дарили главам государств.${ref('d-mus')} В 1984 году ему присвоили звание заслуженного деятеля искусств РСФСР.${ref('d-zdi')}</p>
<figure class="fig"><svg class="plate" viewBox="0 0 300 300" role="img" aria-label="Условный рисунок керамического блюда"><circle cx="150" cy="158" r="132" fill="var(--line)"/><circle cx="150" cy="150" r="132" fill="var(--leb)"/><circle cx="150" cy="150" r="98" fill="var(--bg)"/>${Array.from({length: 16}, (_, i) => `<g transform="rotate(${i * 22.5} 150 150)"><ellipse cx="150" cy="35" rx="9" ry="13" fill="var(--bg)"/><circle cx="150" cy="35" r="4" fill="var(--kry)"/></g>`).join('')}<g fill="var(--leb)"><path d="M98 196v-46h26v46zM176 196v-46h26v46zM132 196v-70h36v70z"/><path d="M94 150q17-34 34 0zM172 150q17-34 34 0zM128 126q22-46 44 0z" fill="var(--kry)"/></g><path d="M84 197h132" stroke="var(--ink)" stroke-width="3"/></svg><figcaption>Рисунок условный. Фотография блюда «Москва праздничная» есть на странице источника</figcaption></figure>
<p>Его племянник Сергей Игоревич тоже стал художником. В своей биографии он написал одну короткую строку про дядю.${ref('d-art')} По ней и удалось понять, что художник Андриан Борцов и Андриан из семейных рассказов – один человек.</p></section>
<section><p class="yr">После войны</p><h2>Моряк, который не вернулся</h2>
<p>Николай уехал учиться в Ленинград, по рассказам – в кораблестроительный институт. Носил морскую форму. После войны он пропал без вести.${ref('d-family')}</p>
<p>Больше о нём ничего не известно. Если найдётся его студенческое дело, в нём будут год рождения, адрес родителей и причина отчисления.${ref('w-nik')}</p></section>
<section><p class="yr">Павлодар</p><h2>Белая Холуница</h2>
<p>В Павлодаре у Валентины и Валерия Бусыгиных, обоих врачей, росли два сына: Вячеслав и Константин. Младший, Константин, погиб ребёнком — несчастный случай на детской площадке. Через какое-то время Валерий ушёл на зимнюю рыбалку и не вернулся. Его не нашли.</p>
<p>Анна Абрамовна жила тогда у дочери. После этих двух потерь её увезли в Белую Холуницу, за две тысячи километров. Название городка давно живёт в семейных рассказах, и долго было неясно, откуда оно там взялось.</p>
<div class="chips" style="justify-content:center;margin-top:24px">${['valentina', 'busygin', 'vyacheslav', 'kostya', 'anna'].map(chip).join('')}</div></section>
<section><p class="yr">1937–2004</p><h2>Две линии</h2>
<p>Вторая половина семьи начинается в Горьком. Там в 1967 году у Вероники Борисовны и Владислава Крылова родилась Татьяна. Она врач и художница. Фамилия Крылова пришла к ней от отца, а Вероника, по рассказам родных, была Лебедева. В семейном документе она записана Крыловой — по мужу.${ref('d-ver')}</p>
<p>Отца Вероники звали Борис: это видно по её отчеству. Мать звали Валентина. Дальше эта линия пока не прослежена.</p>
<p>У Татьяны и Сергея Игоревича двое детей: Сергей и Кира.</p>
<div class="chips" style="justify-content:center;margin-top:24px">${['tatiana', 'father', 'sergey', 'kira'].map(chip).join('')}</div></section>
<section><p class="yr">Дальше</p><h2>О чём спросить родных</h2>
<ul class="ask">${['alexey', 'anna', 'andrian', 'nikolay', 'rimma', 'veronika', 'vlad', 'valentina', 'vyacheslav', 'petr'].map(i => `<li><b>${esc(P[i].short)}</b>${P[i].ask.map(esc).join('. ')}.</li>`).join('')}</ul></section></article>`;
}

/* ---------- панель ---------- */
const pan = $('#panel'); let from = null;
const closePanel = () => { pan.hidden = true; $$('.pin.on').forEach(e => e.classList.remove('on')); if (from?.isConnected) from.focus({preventScroll: true}); from = null; };
const openPanel = h => { if (pan.hidden) from = document.activeElement; pan.innerHTML = `<button class="x" data-x aria-label="Закрыть">${X}</button>${h}`; pan.hidden = false; pan.scrollTop = 0; pan.style.animation = 'none'; pan.offsetWidth; pan.style.animation = ''; $('.x', pan).focus({preventScroll: true}); };
const rel = (p, r) => `<button class="rel" data-p="${p.id}">${av(p)}<span>${esc(p.name)}<small>${r}</small></span></button>`;
function person(id) {
  const p = P[id], kids = PEOPLE.filter(c => c.dad === id || c.mum === id), sib = PEOPLE.filter(c => c.id !== id && ((p.dad && c.dad === p.dad) || (p.mum && c.mum === p.mum)));
  const fam = [p.dad && rel(P[p.dad], 'отец'), p.mum && rel(P[p.mum], 'мать'), p.sp && rel(P[p.sp], 'пара'), ...sib.map(c => rel(c, /а$|я$|вна/.test(c.short.split(' ')[0]) ? 'сестра' : 'брат')), ...kids.map(c => rel(c, /а$|я$|вна/.test(c.short.split(' ')[0]) ? 'дочь' : 'сын'))].filter(Boolean).join('');
  const docs = SCANS.filter(s => s.person === id).map(s => `<button class="dl" data-s="${esc(s.id)}"><b>${esc(s.title)}</b><small>Скан${s.date ? ', ' + esc(s.date) : ''}</small></button>`).join('') + (p.docs || []).map(i => `<button class="dl" data-d="${i}"><b>${esc(D[i].title)}</b><small>${D[i].scan ? hasScan(D[i]) : ''}${esc(D[i].kind)}, ${esc(D[i].date)}</small></button>`).join('') + openWant().filter(d => d.people.includes(id)).map(d => `<button class="dl" data-d="${d.id}" style="background:none;border:1.5px dashed var(--mut)"><b>${esc(d.title)}</b><small>Нужно найти</small></button>`).join('');
  openPanel(`<header>${av(p)}<div><h2>${esc(p.name)}</h2><p>${esc([p.rel, p.years].filter(Boolean).join(', '))}</p></div></header><span class="st ${p.st}">${STAT[p.st]}</span><div class="bio">${p.bio.split('\n').map(t => `<p>${esc(t)}</p>`).join('')}</div><div class="row">${p.x ? `<button class="btn" data-f="${id}">Показать на схеме</button>` : ''}${assets ? `<button class="btn l" data-upp="${id}">Добавить фото</button>` : ''}</div>${p.ask ? `<h3>Что узнать</h3><ul class="q">${p.ask.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}${fam ? `<h3>Семья</h3>${fam}` : ''}${docs ? `<h3>Документы</h3>${docs}` : ''}`);
}
function empty(n) {
  const c = n >> 1, p = byN[c], isF = n % 2 === 0;
  openPanel(`<h2 style="padding-top:4px">${esc(slot(n))}</h2><span class="st gap">Имя неизвестно</span><p>${p ? `${isF ? 'Имя отца прячется в отчестве' : 'Имя матери должно быть в свидетельстве о рождении'}: ищите ${isF ? 'полное имя' : 'документ'} ${esc(p.gen)}.` : `Сначала нужно найти предыдущее звено: ${esc(slot(c).replace(/^./, m => m.toLowerCase()))}.`}</p><h3>Где искать</h3><ul class="q"><li>Свидетельства о рождении и браке у родных</li><li>Запись акта в ЗАГСе, её могут запросить родственники</li><li>Надписи на памятниках и обороты фотографий</li></ul>${p ? `<h3>Чей это родитель</h3>${rel(p, esc(p.rel))}` : ''}`);
}
function place(id) {
  const p = PL[id], ds = DOCS.filter(d => d.place === id); if (view !== 'map') go('map'); if (id !== 'x') { const q = mer(p.lon, p.lat); M.x = q[0] + (innerWidth > 760 ? 200 / M.k : 0); M.y = q[1] + (innerWidth > 760 ? 0 : innerHeight * .3 / M.k); askMap(); }
  openPanel(`<h2 style="padding-top:4px">${esc(p.name)}</h2><p style="color:var(--mut)">${esc(p.sub)}</p><span class="st ${p.st}">${STAT[p.st]}</span><p>${esc(p.text)}</p>${p.chart ? `<h3>Сколько здесь жило людей</h3>${cols()}` : ''}${p.people.length ? `<h3>Кто связан</h3>${p.people.map(i => rel(P[i], esc(P[i].rel))).join('')}` : ''}${ds.length ? `<h3>Документы</h3>${ds.map(d => `<button class="dl" data-d="${d.id}"><b>${esc(d.title)}</b><small>${esc(d.kind)}, ${esc(d.date)}</small></button>`).join('')}` : ''}`);
  $$('.pin').forEach(e => e.classList.toggle('on', e.dataset.pl === id));
}

/* ---------- поиск ---------- */
function find() {
  const q = $('#q').value.trim().toLowerCase().replace(/ё/g, 'е'), ok = (...t) => t.join(' ').toLowerCase().replace(/ё/g, 'е').includes(q);
  const nm = p => p.name.toLowerCase().replace(/ё/g, 'е').startsWith(q) ? 2 : p.name.toLowerCase().replace(/ё/g, 'е').includes(q) ? 1 : 0;
  const pp = PEOPLE.filter(p => ok(p.name, p.rel, p.bio, p.years)).sort((a, b) => q ? nm(b) - nm(a) : 0).slice(0, q ? 20 : 6), dd = q ? DOCS.filter(d => ok(d.title, d.q || '', d.note, d.date || '')) : [], ss = q ? SCANS.filter(s => ok(s.title, s.note, s.date)) : [], ll = q ? PLACES.filter(p => ok(p.name, p.text, p.sub)) : [];
  $('#res').innerHTML = pp.map(p => rel(p, esc(p.rel))).join('') + ss.map(s => `<button class="dl" data-s="${esc(s.id)}"><b>${esc(s.title)}</b><small>Скан</small></button>`).join('') + dd.map(d => `<button class="dl" data-d="${d.id}"><b>${esc(d.title)}</b><small>${hasScan(d)}${esc(d.date || 'нужно найти')}</small></button>`).join('') + ll.map(p => `<button class="dl" data-pl="${p.id}"><b>${esc(p.name)}</b><small>Место</small></button>`).join('') || '<p>Ничего не нашлось. Попробуйте имя, год или название места.</p>';
}
const openFind = () => { $('#q').value = ''; find(); $('#seek').showModal(); };

/* ---------- загрузка ---------- */
let want = null;
$('#u-person').innerHTML = '<option value="">Не знаю или ко всей семье</option>' + PEOPLE.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
function openUp({doc, who, kind} = {}) {
  $('#uf').reset(); $('#msg').textContent = ''; want = doc && D[doc]?.t === 'want' ? doc : null;
  if (doc) { $('#u-title').value = D[doc].title; $('#u-date').value = D[doc].t === 'want' ? '' : D[doc].date; $('#u-person').value = D[doc].people?.[0] || ''; }
  if (who) $('#u-person').value = who; if (kind) $('#u-kind').value = kind; $('#up').showModal();
}
$('#elder').onclick = () => focusP('savva');
$('#u-no').onclick = () => $('#up').close();
$('#uf').onsubmit = async e => {
  e.preventDefault(); const f = $('#u-file').files[0]; if (!f || !assets || !db) return; const go = $('#u-go'); go.disabled = true; $('#msg').textContent = 'Загружаю…';
  try {
    const a = await assets.upload(f), id = 's' + Date.now().toString(36);
    await db.doc('scans/' + id).set({asset: a.id, img: /^image\//.test(a.contentType || f.type), title: $('#u-title').value.trim(), date: $('#u-date').value.trim(), person: $('#u-person').value, kind: $('#u-kind').value, note: $('#u-note').value.trim(), want: want || '', at: Date.now()});
    $('#up').close(); if (!V.hidden) openDoc('s', id);
  } catch (err) { $('#msg').textContent = 'Не сохранилось: ' + (err?.message || 'попробуйте ещё раз'); }
  go.disabled = false;
};
async function delScan(b) {
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно удалить? Вернуть нельзя'; return; }
  const s = SCANS.find(x => x.id === b.dataset.del); b.disabled = true;
  try { await db.doc('scans/' + s.id).delete(); closeDoc(); await assets.delete(s.asset); } catch (err) { b.textContent = 'Не удалилось: ' + (err?.message || ''); b.disabled = false; }
}
const redraw = () => { drawTree(); drawDocs(); drawTime(); };
(async () => {
  if (!window.claude?.use) return;
  [db, assets] = await Promise.all([claude.use('db').catch(() => null), claude.use('assets').catch(() => null)]);
  if (!db) assets = null; $('#add').hidden = !assets; redraw(); if (!db) return;
  db.collection('scans').onSnapshot(s => { SCANS = s.docs.map(d => ({...d.data(), id: d.id})).sort((a, b) => b.at - a.at); redraw(); }, () => {});
})();

/* ---------- навигация ---------- */
const NAMES = {tree: 'derevo', docs: 'dokumenty', time: 'hronika', map: 'mesta', story: 'istoriya'};
const MODES = {tree: [['fan', 'Веер'], ['sch', 'Схема']], docs: [['gal', 'Галерея'], ['idx', 'Список']], time: [['fam', 'Семья'], ['old', 'Вятка'], ['all', 'Всё']], map: [['vya', 'Вятка'], ['all', 'Все места']]};
function bars() {
  $$('#nav button').forEach(b => b.dataset.go === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const m = MODES[view]; $('#mode').hidden = !m; if (m) $('#mode').innerHTML = m.map(([k, t]) => `<button data-m="${k}" aria-pressed="${modes[view] === k}">${t}</button>`).join('');
  $('#ctl').hidden = !(view === 'tree' || view === 'map'); $('#zv').hidden = view === 'map';
}
function go(v, push = true) {
  view = v; $$('.view').forEach(e => e.classList.toggle('on', e.id === v)); if (push && location.hash.slice(1) !== NAMES[v]) location.hash = NAMES[v];
  bars(); if (v === 'tree') putT(); if (v === 'map') { if (!go.m) { go.m = 1; fitM(); } askMap(); }
}
const route = () => { const v = Object.keys(NAMES).find(k => NAMES[k] === location.hash.slice(1)) || 'tree'; if (v !== view) { closePanel(); go(v, false); } };
addEventListener('hashchange', route);
document.addEventListener('click', e => {
  const im = e.target.closest('#viewer .pic img'); if (im) return im.classList.toggle('big');
  const b = e.target.closest('button,[data-p],[data-n],[data-scheme]'); if (!b) return; const s = b.dataset, dlg = b.closest('#seek');
  if (dlg && (s.p || s.d || s.pl || s.s)) dlg.close();
  if (s.go) { closePanel(); if (s.go === view) $('#' + view).scrollTo({top: 0}); go(s.go); }
  else if (s.m) { modes[view] = s.m; bars(); ({tree() { drawTree(); fitT(); }, docs: drawDocs, time() { drawTime(); $('#time').scrollTop = 0; }, map: fitM})[view](); }
  else if (s.scheme) { modes.tree = 'sch'; bars(); drawTree(); fitT(); }
  else if (s.p) { if (!V.hidden) closeDoc(); person(s.p); }
  else if (s.n) empty(+s.n);
  else if (s.pl) { if (!V.hidden) closeDoc(); place(s.pl); }
  else if (s.f) focusP(s.f);
  else if (s.d) openDoc('d', s.d); else if (s.s) openDoc('s', s.s);
  else if (s.st) step(+s.st); else if ('close' in s) closeDoc(); else if ('x' in s) closePanel();
  else if (s.up) openUp({doc: s.up}); else if (s.upp) openUp({who: s.upp, kind: 'photo'}); else if (s.del) delScan(b);
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openFind(); return; }
  if ($('dialog[open]')) return;
  if (e.key === 'Escape') V.hidden ? pan.hidden || closePanel() : closeDoc();
  if (!V.hidden && e.key === 'ArrowRight') step(1); if (!V.hidden && e.key === 'ArrowLeft') step(-1);
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.seg')) { e.preventDefault(); e.target.closest('.seg').dispatchEvent(new MouseEvent('click', {bubbles: true})); }
});
$('#find').onclick = openFind; $('#seek-x').onclick = () => $('#seek').close(); $('#seek').onclick = e => { if (e.target === $('#seek')) $('#seek').close(); }; $('#q').oninput = find; $('#add').onclick = () => openUp();
const zb = f => view === 'map' ? zoomM(f, innerWidth / 2, innerHeight / 2) : zoomT(f, innerWidth / 2, innerHeight / 2);
$('#zi').onclick = () => zb(1.35); $('#zo').onclick = () => zb(1 / 1.35); $('#zf').onclick = () => view === 'map' ? fitM() : fitT();
let rw = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - rw) > 2 || view === 'tree') { rw = innerWidth; fitT(); } if (view === 'map') askMap(); });
new MutationObserver(askMap).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
drawTree(); fitT(); drawDocs(); drawTime(); drawStory(); bars(); route();
}
