import { register, caGate, linkGate, ownPairUrl } from './register.js';
import { createPoller, loadTrending, loadOwnPair, dedupe } from './market.js';
import { initMotion, countTo, reduced } from './motion.js';

document.documentElement.classList.add('js');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

const ICON = {
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A1.5 1.5 0 0 1 6.5 5H15"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  // Official X mark (simple-icons path)
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg>',
  // Official GitHub Octicon mark-github 24
  github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1C5.923 1 1 5.923 1 12c0 4.867 3.149 8.979 7.521 10.436.55.096.756-.233.756-.522 0-.262-.013-1.128-.013-2.049-2.764.509-3.479-.674-3.699-1.292-.124-.317-.66-1.293-1.127-1.554-.385-.207-.936-.715-.014-.729.866-.014 1.485.797 1.691 1.128.99 1.663 2.571 1.196 3.204.907.096-.715.385-1.196.701-1.471-2.448-.275-5.005-1.224-5.005-5.432 0-1.196.426-2.186 1.128-2.956-.111-.275-.496-1.402.11-2.915 0 0 .921-.288 3.024 1.128a10.193 10.193 0 0 1 2.75-.371c.936 0 1.871.123 2.75.371 2.104-1.43 3.025-1.128 3.025-1.128.605 1.513.221 2.64.111 2.915.701.77 1.127 1.747 1.127 2.956 0 4.222-2.571 5.157-5.019 5.432.399.344.743 1.004.743 2.035 0 1.471-.014 2.654-.014 3.025 0 .289.206.632.756.522C19.851 20.979 23 16.854 23 12c0-6.077-4.922-11-11-11Z"/></svg>',
};

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1800);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = el('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {} ta.remove(); return ok;
  }
}
function wireCopy(btn, getText, label = 'Copied') {
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (await copyText(getText())) {
      btn.classList.add('done'); const old = btn.innerHTML; btn.innerHTML = ICON.check; toast(label);
      setTimeout(() => { btn.classList.remove('done'); btn.innerHTML = old; }, 1400);
    }
  });
}

/* ------------------------------------------------------------------ *
 * Gate: contract slot at top of page
 * ------------------------------------------------------------------ */
const gate = caGate(register.ca);

function renderCA() {
  const slot = $('#ca-slot');
  slot.dataset.state = gate.branch;
  const old = $('#ca-value'); const label = $('.ca-label', slot);
  if (gate.branch === 'stated') {
    label.textContent = 'Contract';
    const btn = el('button', 'ca-value'); btn.id = 'ca-value'; btn.type = 'button';
    btn.setAttribute('aria-label', 'Copy contract address ' + gate.address);
    btn.append(el('span', null, gate.address));
    const ic = el('span', 'ca-copy'); ic.innerHTML = ICON.copy; btn.append(ic);
    const fb = el('span', 'ca-feedback', 'Copied'); fb.setAttribute('aria-live', 'polite');
    old.replaceWith(btn); slot.append(fb);
    btn.addEventListener('click', async () => {
      if (await copyText(gate.address)) {
        slot.classList.add('copied'); ic.innerHTML = ICON.check; toast('Contract address copied');
        setTimeout(() => { slot.classList.remove('copied'); ic.innerHTML = ICON.copy; }, 1600);
      } else {
        const r = document.createRange(); r.selectNodeContents(btn.firstChild); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        toast('Address selected. Press Ctrl+C to copy');
      }
    });
  } else {
    label.textContent = gate.branch === 'unconfirmed' ? 'Contract (unconfirmed)' : 'Contract';
    old.textContent = gate.branch === 'unconfirmed' ? 'Address under review' : 'Not announced yet';
    old.setAttribute('aria-disabled', 'true');
  }
}

/* socials: store URL, derive handle, no href unless stated */
function renderSocials() {
  const host = $('#socials');
  for (const [key, name] of [['x', 'X'], ['github', 'GitHub']]) {
    const g = linkGate(register[key]);
    let node;
    if (g.href) {
      node = el('a', 'social'); node.href = g.href; node.target = '_blank'; node.rel = 'noopener noreferrer';
      node.setAttribute('aria-label', name + (g.handle ? ' ' + g.handle : ''));
    } else {
      node = el('span', 'social is-inert'); node.setAttribute('role', 'img'); node.setAttribute('aria-disabled', 'true');
      node.setAttribute('aria-label', name + ', link not announced yet');
    }
    node.innerHTML = ICON[key]; host.append(node);
  }
}

/* ------------------------------------------------------------------ *
 * Formatting
 * ------------------------------------------------------------------ */
const usdCompact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });
const fmt = {
  price(n) {
    if (n == null) return '—';
    if (n >= 1000) return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
    if (n >= 1) return '$' + n.toFixed(2);
    if (n >= 0.01) return '$' + n.toFixed(4);
    if (n === 0) return '$0';
    const d = Math.min(10, 2 - Math.floor(Math.log10(n)) + 2);
    return '$' + n.toFixed(d);
  },
  change(n) { return n == null ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2) + '%'; },
  usd(n) { return n == null ? '—' : usdCompact.format(n); },
  int(n) { return Math.round(n).toLocaleString('en-US'); },
};

/* ------------------------------------------------------------------ *
 * Market board
 * ------------------------------------------------------------------ */
const state = { trending: [], own: null, ownError: false, sort: 'volume', status: 'loading', everLoaded: false };
const ROWS = 10; // row 1 own/placeholder + rows 2-10 trending
const rowsHost = $('#rows');
const rowEls = new Map(); // key -> {root, cells}

function letterTile(sym, key) {
  const t = el('span', 'tl c' + (1 + ([...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % 4)), (sym || '?').slice(0, 1).toUpperCase());
  t.setAttribute('aria-hidden', 'true'); return t;
}
function logoTile(row) {
  if (!row.logo) return letterTile(row.symbol, row.key);
  const wrap = el('span', 'tl'); wrap.style.background = 'transparent';
  const img = new Image(); img.alt = ''; img.width = 40; img.height = 40; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
  img.onerror = () => { wrap.replaceWith(letterTile(row.symbol, row.key)); };
  img.src = row.logo; wrap.append(img); return wrap;
}

function skeletonRow(i) {
  const r = el('div', 'row fade-in'); r.style.setProperty('--i', i); r.setAttribute('role', 'row'); r.dataset.skel = '1';
  r.innerHTML = '<span class="rk skel" style="width:20px"></span><span class="tok"><span class="tl skel" style="background:none"></span><span class="tn" style="flex:1"><span class="skel" style="width:60%;margin-bottom:6px"></span><span class="skel" style="width:35%;height:10px"></span></span></span><span class="skel block px"></span><span class="skel block ch"></span><span class="skel block vol"></span><span class="skel block liq"></span><span></span>';
  return r;
}

function buildRow(rank, data, opts = {}) {
  const r = el('div', 'row spot' + (opts.own ? ' own' : ''));
  r.setAttribute('role', 'row');
  const rk = el('span', 'rk', String(rank).padStart(2, '0'));
  const tok = el('span', 'tok');
  const tn = el('span', 'tn'); const strong = el('strong', null, data.symbol); const sub = el('span', null, data.name); tn.append(strong, sub);
  const px = el('span', 'cell px'); px.dataset.l = 'Price';
  const ch = el('span', 'cell ch');
  const vol = el('span', 'cell vol'); vol.dataset.l = 'Vol';
  const liq = el('span', 'cell liq'); liq.dataset.l = 'Liq';
  const cp = el('button', 'cp'); cp.type = 'button'; cp.innerHTML = ICON.copy;
  r.append(rk, tok, px, ch, vol, liq, cp);
  return { root: r, rk, tok, strong, sub, px, ch, vol, liq, cp, lastLogo: null };
}

function setCell(cell, value, kind, first) {
  if (kind === 'ch') cell.classList.toggle('up', value > 0), cell.classList.toggle('dn', value < 0);
  const f = kind === 'ch' ? fmt.change : kind === 'px' ? fmt.price : fmt.usd;
  if (value == null) { cell.textContent = '—'; cell._v = null; return; }
  countTo(cell, value, f, { first: first || cell._v == null, prev: cell._v, flash: cell._v != null && cell._v !== value });
  cell._v = value;
}

function fillRow(ref, rank, d, first) {
  ref.rk.textContent = String(rank).padStart(2, '0');
  ref.strong.textContent = d.symbol; ref.sub.textContent = d.name;
  const sig = d.logo || '';
  if (ref.lastLogo !== sig) { ref.tok.replaceChildren(logoTile(d), ref.tn || (ref.tn = (() => { const t = el('span', 'tn'); t.append(ref.strong, ref.sub); return t; })())); ref.lastLogo = sig; }
  setCell(ref.px, d.price, 'px', first); setCell(ref.ch, d.change, 'ch', first);
  setCell(ref.vol, d.volume, 'usd', first); setCell(ref.liq, d.liquidity, 'usd', first);
  ref.cp.disabled = !d.address;
  ref.cp.onclick = null;
  if (d.address) { ref.cp.setAttribute('aria-label', 'Copy ' + d.symbol + ' address'); ref.cp.dataset.addr = d.address; }
}

function sortRows(rows) {
  const k = state.sort;
  const val = (r) => (k === 'change' ? r.change : k === 'liquidity' ? r.liquidity : r.volume);
  return [...rows].sort((a, b) => (val(b) ?? -Infinity) - (val(a) ?? -Infinity));
}

function ownRowData() {
  if (gate.branch === 'stated' && state.own) {
    return { key: 'own', symbol: state.own.symbol || 'FRZM', name: state.own.name || 'Freezium', address: gate.address, logo: null, ...state.own };
  }
  return null;
}

function renderOwnRow() {
  const old = rowEls.get('own');
  let ref = old;
  const pending = gate.branch !== 'stated';
  if (!ref) {
    ref = buildRow(1, { symbol: 'Freezium', name: 'Own token' }, { own: true });
    ref.tn = null; rowEls.set('own', ref); rowsHost.prepend(ref.root);
  }
  // Brand logo from brand/ folder; letter tile only as fallback if the file fails
  const logoSig = 'brand';
  if (ref.lastLogo !== logoSig) {
    const wrap = el('span', 'tl'); wrap.style.background = 'var(--brand)';
    const img = new Image(); img.alt = ''; img.width = 40; img.height = 40; img.src = '/img/logo-192.png';
    img.onerror = () => { wrap.replaceWith(letterTile('F', 'own')); };
    wrap.append(img);
    const tn = el('span', 'tn'); tn.append(ref.strong, ref.sub); ref.tn = tn;
    ref.tok.replaceChildren(wrap, tn); ref.lastLogo = logoSig;
  }
  ref.rk.textContent = '01';
  ref.root.classList.toggle('pending', pending);
  if (pending) {
    ref.strong.textContent = 'Freezium'; ref.sub.textContent = 'Awaiting contract';
    for (const c of [ref.px, ref.ch, ref.vol, ref.liq]) { c.innerHTML = '<span class="dots" aria-hidden="true">· · · · ·</span><span class="sr">pending</span>'; c.classList.remove('up', 'dn'); c._v = null; }
    ref.cp.disabled = true; ref.cp.setAttribute('aria-label', 'Copy unavailable until contract is announced');
    ref.root.setAttribute('aria-disabled', 'true');
    return;
  }
  ref.root.removeAttribute('aria-disabled');
  const d = state.own;
  ref.strong.textContent = (d && d.symbol) || 'Freezium';
  ref.sub.textContent = (d && d.name) || 'Own token';
  if (!ref.sub.querySelector('.tag')) ref.sub.append(el('span', 'tag', 'Yours'));
  if (d) {
    setCell(ref.px, d.price, 'px', false); setCell(ref.ch, d.change, 'ch', false);
    setCell(ref.vol, d.volume, 'usd', false); setCell(ref.liq, d.liquidity, 'usd', false);
  } else {
    for (const c of [ref.px, ref.ch, ref.vol, ref.liq]) if (c._v == null) c.textContent = '—';
  }
  ref.cp.disabled = false; ref.cp.setAttribute('aria-label', 'Copy contract address');
  ref.cp.onclick = null;
  ref.cp.dataset.addr = gate.address;
}

function renderTrending() {
  const rows = sortRows(dedupe(state.trending, gate.address)).slice(0, ROWS - 1);
  const keep = new Set(['own']);
  rows.forEach((d, i) => {
    keep.add(d.key);
    let ref = rowEls.get(d.key);
    const first = !ref;
    if (!ref) { ref = buildRow(i + 2, d); rowEls.set(d.key, ref); ref.root.classList.add('fade-in'); ref.root.style.setProperty('--i', i); }
    fillRow(ref, i + 2, d, first);
    rowsHost.append(ref.root); // reorder in place
  });
  for (const [k, ref] of rowEls) if (!keep.has(k)) { ref.root.remove(); rowEls.delete(k); }
  $$('.spot', rowsHost).forEach(bindSpot);
}

function bindSpot(n) {
  if (n._spot) return; n._spot = true;
  n.addEventListener('pointermove', (e) => { const b = n.getBoundingClientRect(); n.style.setProperty('--gx', e.clientX - b.left + 'px'); n.style.setProperty('--gy', e.clientY - b.top + 'px'); });
}

// delegated copy for token rows
rowsHost.addEventListener('click', async (e) => {
  const b = e.target.closest('.cp'); if (!b || b.disabled || !b.dataset.addr) return;
  if (await copyText(b.dataset.addr)) {
    b.classList.add('done'); const old = b.innerHTML; b.innerHTML = ICON.check; toast('Address copied');
    setTimeout(() => { b.classList.remove('done'); b.innerHTML = old; }, 1400);
  }
});

function showSkeleton() {
  rowsHost.replaceChildren(); rowEls.clear();
  renderOwnRow(); // row 1 is real from first paint: brand placeholder, or own data once fetched
  for (let i = 1; i < ROWS; i++) rowsHost.append(skeletonRow(i));
  const tr = $('#ticker-track'); tr.replaceChildren();
  for (let i = 0; i < 14; i++) tr.append(el('span', 'tick-skel skel'));
}

function showDashes(msg) {
  rowsHost.replaceChildren(); rowEls.clear();
  renderOwnRow();
  for (let i = 0; i < ROWS - 1; i++) {
    const ref = buildRow(i + 2, { symbol: '—', name: '—' });
    for (const c of [ref.px, ref.ch, ref.vol, ref.liq]) c.textContent = '—';
    ref.strong.textContent = '—'; ref.sub.textContent = '—'; ref.cp.disabled = true;
    const t = el('span', 'tl c1', '—'); ref.tok.replaceChildren(t, (() => { const n = el('span', 'tn'); n.append(ref.strong, ref.sub); return n; })());
    rowsHost.append(ref.root);
  }
  setNote(msg, true);
}

function setNote(msg, err) { const n = $('#board-note'); n.textContent = msg || ''; n.classList.toggle('err', !!err); }

function renderTicker() {
  const items = state.trending.slice(0, 10);
  if (!items.length) return;
  const tr = $('#ticker-track');
  const build = () => items.map((d) => {
    const s = el('span', 'tick');
    s.append(logoTileSmall(d), el('b', null, d.symbol), el('span', 'px', fmt.price(d.price)),
      el('span', 'ch ' + (d.change > 0 ? 'up' : d.change < 0 ? 'dn' : ''), fmt.change(d.change)));
    return s;
  });
  tr.replaceChildren(...build(), ...build().map((n) => (n.setAttribute('aria-hidden', 'true'), n)));
}
function logoTileSmall(d) {
  const t = d.logo ? (() => { const w = el('span', 'tl'); w.style.background = 'transparent'; const i = new Image(); i.alt = ''; i.width = 22; i.height = 22; i.referrerPolicy = 'no-referrer'; i.onerror = () => { w.replaceWith(letterTile(d.symbol, d.key)); }; i.src = d.logo; w.append(i); return w; })() : letterTile(d.symbol, d.key);
  t.style.width = t.style.height = '22px'; t.style.fontSize = '11px'; return t;
}

function setStatus(s, err) {
  state.status = s;
  const pill = $('#status-pill'); pill.dataset.status = s;
  $('#status-text').textContent = { live: 'Live on Elysium', loading: 'Connecting', paused: 'Paused while hidden', stale: 'Reconnecting, showing last data', error: 'Source unreachable' }[s] || s;
  if (s === 'error') setNote('The market source could not be reached. Retrying with backoff.', true);
  else if (s === 'stale') setNote('Refresh failed. Showing the last good figures while retrying.', true);
  else if (s === 'live') setNote('Top nine pools by 24h volume, beneath the pinned first row.');
  else if (s === 'paused') setNote('Updates rest while this tab is hidden.');
}

function updateBoardVolume() {
  const stat = $('#stat-volume'); if (!stat) return;
  const total = state.trending.slice(0, 10).reduce((a, r) => a + (r.volume || 0), 0);
  if (state.trending.length) countTo(stat, total, fmt.usd, { first: stat._v == null, prev: stat._v, flash: stat._v != null && stat._v !== total }), (stat._v = total);
  else stat.textContent = '—';
}

function startMarket() {
  showSkeleton();
  if (register.marketSource.state !== 'stated') { showDashes('Market source not configured.'); return; }
  const poll = createPoller({
    load: loadTrending(register.marketSource.url),
    onData(rows) {
      const firstLoad = !state.everLoaded;
      state.trending = rows; state.everLoaded = true;
      if (firstLoad) $$('[data-skel]', rowsHost).forEach((n) => n.remove());
      renderOwnRow(); renderTrending(); renderTicker(); updateBoardVolume();
    },
    onStatus(s) { if (s === 'error' && !state.everLoaded) showDashes(''); setStatus(s); },
  });
  poll.start();

  // Own pair feed exists only on the stated branch of the gate
  if (gate.branch === 'stated') {
    createPoller({
      load: loadOwnPair(ownPairUrl(gate.address)),
      onData(d) { state.own = d; state.ownError = false; if (state.everLoaded) { renderOwnRow(); renderTrending(); } else renderOwnPending(); },
      onStatus() {},
    }).start();
  }
}
function renderOwnPending() { /* own data waits for first board render */ }

// sort tabs
$('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sort]'); if (!b) return;
  state.sort = b.dataset.sort;
  const tabs = $('.tabs'); $$('[data-sort]', tabs).forEach((x, i) => { const on = x === b; x.setAttribute('aria-selected', on); if (on) tabs.dataset.i = i; });
  if (state.everLoaded) renderTrending();
});

/* ------------------------------------------------------------------ *
 * Flow tabs + panels
 * ------------------------------------------------------------------ */
const ch = register.chain;
function frow(label, value, opts = {}) {
  const r = el('div', 'frow'); const dt = el('dt', null, label); const dd = el('dd');
  const code = el('code', null, value); dd.append(code);
  if (opts.copy) { const b = el('button', 'cp'); b.type = 'button'; b.innerHTML = ICON.copy; b.setAttribute('aria-label', 'Copy ' + label); wireCopy(b, () => opts.copy, label + ' copied'); dd.append(b); }
  if (opts.href) { const a = el('a'); a.href = opts.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.append(code); dd.prepend(a); }
  r.append(dt, dd); return r;
}
const panels = [
  () => ({ title: 'Live board', big: '10', sub: 'rows on screen, refreshed every minute', rows: [frow('Source', 'GeckoTerminal'), frow('Pinned row', 'Slot one'), frow('While hidden', 'Rests')] }),
  () => ({ title: 'Contract gate', big: gate.branch === 'stated' ? 'Open' : 'Sealed', sub: gate.branch === 'stated' ? 'address is pinned above everything' : 'waiting for the announcement', rows: [frow('Top strip', gate.branch === 'stated' ? 'Address shown' : 'Placeholder'), frow('First row', gate.branch === 'stated' ? 'Pinned' : 'Brand mark'), frow('Pool board', 'Unaffected')] }),
  () => ({ title: 'Network kit', big: String(ch.chainId), sub: 'chain id, hex ' + ch.chainIdHex, rows: [frow('RPC', ch.rpc.replace('https://', ''), { copy: ch.rpc }), frow('Currency', ch.currency, { copy: ch.currency }), frow('Explorer', ch.explorer.replace('https://', ''), { href: ch.explorer })] }),
];
function showPanel(i) {
  const p = panels[i](); const host = $('#how-panel');
  const wrap = el('div', 'panel-in');
  const face = el('div', 'face'); face.append(el('h3', null, p.title), el('strong', null, p.big), el('span', null, p.sub));
  const body = el('dl', 'fbody'); body.style.margin = 0; p.rows.forEach((r) => body.append(r));
  wrap.append(face, body); host.replaceChildren(wrap);
}
$('#how-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.how-trigger'); if (!b) return;
  $$('.how-trigger').forEach((x) => { const on = x === b; x.toggleAttribute('data-active', on); x.setAttribute('aria-selected', on); });
  showPanel(+b.dataset.step);
});

/* gate cards reflect the live branch */
$(gate.branch === 'stated' ? '#gate-stated' : '#gate-absent').classList.add('live');

/* faq */
$('#faq-list').addEventListener('click', (e) => {
  const b = e.target.closest('.faq-trigger'); if (!b) return;
  const open = b.getAttribute('aria-expanded') === 'true';
  $$('.faq-trigger').forEach((x) => x.setAttribute('aria-expanded', 'false'));
  b.setAttribute('aria-expanded', String(!open));
});

/* drawer */
const setMenu = (open) => { document.body.classList.toggle('menu-open', open); $('#drawer').setAttribute('aria-hidden', String(!open)); $('#menu-toggle').setAttribute('aria-expanded', String(open)); };
$('#menu-toggle').addEventListener('click', () => setMenu(true));
$('#menu-close').addEventListener('click', () => setMenu(false));
$('#scrim').addEventListener('click', () => setMenu(false));
$$('#drawer a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

/* register-bound copy: facts come from the register; the HTML text is only a no-script fallback */
const regGet = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), register);
$$('[data-tpl]').forEach((n) => {
  const t = n.dataset.tpl.replace(/\{([\w.]+)\}/g, (_, p) => { const v = regGet(p); return v == null ? '' : v; });
  const inner = n.tagName === 'P' ? n.querySelector(':scope > span') : null;
  (inner || n).textContent = t;
});
$$('[data-count-reg]').forEach((n) => { const v = regGet(n.dataset.countReg); if (v != null) { n.dataset.count = v; n.textContent = v; } });

/* boot */
renderCA(); renderSocials(); showPanel(0);
renderOwnRowSafe();
function renderOwnRowSafe() { /* own row is created when the board first renders; skeleton covers the wait */ }
$$('.spot').forEach(bindSpot);
initMotion();
startMarket();
