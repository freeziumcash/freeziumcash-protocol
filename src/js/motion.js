const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
let forced = false;
export const reduced = () => mq.matches || forced;
const ease = (t) => 1 - Math.pow(1 - t, 3);

/** Count a cell toward a value. First paint counts up from zero; later changes tween from the old value and flash. */
export function countTo(node, value, format, { first = false, prev = null, flash = false } = {}) {
  cancelAnimationFrame(node._raf);
  if (flash && prev != null) {
    node.classList.remove('flash-up', 'flash-dn'); void node.offsetWidth;
    node.classList.add(value >= prev ? 'flash-up' : 'flash-dn');
  }
  if (reduced()) { node.textContent = format(value); return; }
  const from = first || prev == null ? 0 : prev;
  const dur = first ? 900 : 550;
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    node.textContent = format(from + (value - from) * ease(k));
    if (k < 1) node._raf = requestAnimationFrame(step); else node.textContent = format(value);
  };
  node._raf = requestAnimationFrame(step);
}

function initReveal() {
  const nodes = [...document.querySelectorAll('.reveal')];
  // stagger index = position among reveal siblings, capped
  const seen = new Map();
  for (const n of nodes) { const p = n.parentElement; const i = seen.get(p) || 0; n.style.setProperty('--i', Math.min(i, 6)); seen.set(p, i + 1); }
  if (reduced() || !('IntersectionObserver' in window)) { nodes.forEach((n) => n.classList.add('is-visible')); runCounters(); return; }
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); const c = e.target.querySelector('[data-count]'); if (c) runCounter(c); }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  nodes.forEach((n) => io.observe(n));
}
function runCounter(c) {
  const v = +c.dataset.count; const f = c.dataset.fmt === 'int' ? (n) => Math.round(n).toLocaleString('en-US').replace(/,/g, '') : (n) => String(Math.round(n));
  countTo(c, v, f, { first: true });
}
function runCounters() { document.querySelectorAll('[data-count]').forEach((c) => { c.textContent = c.dataset.count; }); }

function initProgress() {
  const bar = document.getElementById('progress');
  let tick = false;
  const upd = () => { tick = false; const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener('resize', upd); upd();
}

function initParallax() {
  const hero = document.getElementById('home');
  const layers = [...hero.querySelectorAll('[data-depth]')];
  let px = 0, py = 0, tx = 0, ty = 0, raf = 0;
  const apply = () => {
    raf = 0; px += (tx - px) * 0.08; py += (ty - py) * 0.08;
    const sy = Math.min(scrollY, innerHeight);
    for (const l of layers) {
      const d = +l.dataset.depth;
      l.style.transform = `translate3d(${px * d * 120}px, ${py * d * 80 + sy * d * 2.2}px, 0)`;
    }
    if (Math.abs(tx - px) > 0.002 || Math.abs(ty - py) > 0.002) raf = requestAnimationFrame(apply);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(apply); };
  hero.addEventListener('pointermove', (e) => { const b = hero.getBoundingClientRect(); tx = (e.clientX - b.left) / b.width - 0.5; ty = (e.clientY - b.top) / b.height - 0.5; kick(); });
  hero.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });
  addEventListener('scroll', kick, { passive: true });
}

function initSnow() {
  document.querySelectorAll('canvas.snow').forEach((cv) => {
    const ctx = cv.getContext('2d'); let w = 0, h = 0, flakes = [], raf = 0, visible = false;
    const paint = () => {
      ctx.clearRect(0, 0, w, h); ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--white').trim() || 'white';
      for (const f of flakes) { ctx.globalAlpha = 0.35 + f.r / 8; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill(); }
    };
    const size = () => {
      const b = cv.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio || 1, 2);
      w = cv.width = b.width * dpr; h = cv.height = b.height * dpr;
      flakes = Array.from({ length: Math.round(Math.min(90, b.width / 12)) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (0.8 + Math.random() * 2.2) * dpr, v: (0.25 + Math.random() * 0.7) * dpr, s: Math.random() * 6.28 }));
      paint();
    };
    const frame = () => {
      raf = 0; if (!visible || reduced() || document.hidden) return;
      for (const f of flakes) { f.y += f.v; f.s += 0.01; f.x += Math.sin(f.s) * 0.4; if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; } }
      paint(); raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf && visible && !reduced()) raf = requestAnimationFrame(frame); };
    size(); addEventListener('resize', size);
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; kick(); }).observe(cv);
    document.addEventListener('visibilitychange', kick);
    addEventListener('motionchange', kick);
  });
}

function initWords() {
  const host = document.getElementById('mission-copy'); if (!host) return;
  const words = [];
  const split = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.append(t); return; }
          const w = document.createElement('span'); w.className = 'word'; w.textContent = t; words.push(w); frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) split(child);
    }
  };
  split(host);
  const paint = () => {
    if (reduced()) { words.forEach((w) => { w.style.opacity = 1; }); return; }
    const r = host.getBoundingClientRect(), vh = innerHeight;
    const p = Math.max(0, Math.min(1, (vh * 0.88 - r.top) / (r.height + vh * 0.38)));
    const n = words.length;
    words.forEach((w, i) => { const k = Math.max(0, Math.min(1, p * (n + 4) - i)); w.style.opacity = (0.2 + 0.8 * k).toFixed(3); });
  };
  let t = false;
  addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(() => { t = false; paint(); }); } }, { passive: true });
  addEventListener('resize', paint); addEventListener('motionchange', paint); paint();
}

function initRail() {
  const links = [...document.querySelectorAll('#rail a')]; if (!links.length) return;
  const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { links.forEach((l) => l.classList.remove('active')); const a = map.get(e.target.id); if (a) a.classList.add('active'); }
  }, { rootMargin: '-45% 0px -50% 0px' });
  map.forEach((_, id) => { const n = document.getElementById(id); if (n) io.observe(n); });
}

function initMotionToggle() {
  const btn = document.getElementById('motion-toggle'); if (!btn) return;
  const label = btn.querySelector('span');
  const apply = () => {
    document.documentElement.classList.toggle('reduced', reduced());
    btn.setAttribute('aria-pressed', String(forced)); label.textContent = forced ? 'Play motion' : 'Pause motion';
    dispatchEvent(new Event('motionchange'));
  };
  btn.addEventListener('click', () => { forced = !forced; apply(); });
  mq.addEventListener('change', apply);
  if (mq.matches) btn.hidden = true;
}

export function initMotion() {
  document.documentElement.classList.toggle('reduced', reduced());
  initReveal(); initProgress(); initParallax(); initSnow(); initWords(); initRail(); initMotionToggle();
}
