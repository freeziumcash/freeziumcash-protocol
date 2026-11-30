// Market data layer. Follows register.marketSource only; the contract gate never touches this file.

export const POLL_MS = 60000;
export const BACKOFF_BASE_MS = 2000;
export const BACKOFF_MAX_MS = 60000;
export const FETCH_TIMEOUT_MS = 12000;

export function backoffDelay(attempt) {
  return Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, attempt - 1));
}

const num = (v) => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
};

/** GeckoTerminal trending_pools (include=base_token) -> rows sorted by 24h volume, descending. */
export function parsePools(json) {
  const tokens = new Map();
  for (const inc of json.included || []) {
    if (inc.type === 'token') tokens.set(inc.id, inc.attributes || {});
  }
  const rows = [];
  for (const p of json.data || []) {
    const a = p.attributes || {};
    const tokId = p.relationships?.base_token?.data?.id;
    const t = tokens.get(tokId) || {};
    const address = (t.address || (tokId ? tokId.split('_').pop() : '') || '').toLowerCase();
    const pair = String(a.name || '').split('/')[0].trim();
    rows.push({
      key: p.id,
      address,
      symbol: t.symbol || pair || '?',
      name: t.name || pair || 'Unknown',
      logo: typeof t.image_url === 'string' && /^https:\/\//.test(t.image_url) ? t.image_url : null,
      price: num(a.base_token_price_usd),
      change: num(a.price_change_percentage?.h24),
      volume: num(a.volume_usd?.h24),
      liquidity: num(a.reserve_in_usd),
    });
  }
  rows.sort((x, y) => (y.volume ?? -1) - (x.volume ?? -1));
  return rows;
}

/** DexScreener token-pairs: array of pairs (or {pairs:[]}); take pairs[0]. */
export function pickOwnPair(res) {
  const pairs = Array.isArray(res) ? res : res?.pairs;
  const p = pairs && pairs[0];
  if (!p) return null;
  return {
    price: num(p.priceUsd),
    change: num(p.priceChange?.h24),
    volume: num(p.volume?.h24),
    liquidity: num(p.liquidity?.usd),
    symbol: p.baseToken?.symbol || null,
    name: p.baseToken?.name || null,
  };
}

/** Remove the own token from trending rows so it only appears pinned at #1. */
export function dedupe(rows, address) {
  if (!address) return rows;
  const a = address.toLowerCase();
  return rows.filter((r) => r.address !== a);
}

async function getJSON(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Poller: every 60s, exponential backoff on failure, paused while the tab is hidden,
 * immediate fetch on visible. Keeps last good data when a refresh fails.
 */
export function createPoller({ load, onData, onStatus }) {
  let timer = null;
  let attempts = 0;
  let inflight = false;
  let hasData = false;
  let stopped = false;

  const clear = () => { if (timer) { clearTimeout(timer); timer = null; } };
  const schedule = (ms) => { clear(); if (!stopped && !document.hidden) timer = setTimeout(tick, ms); };

  async function tick() {
    if (inflight || stopped) return;
    inflight = true;
    clear();
    try {
      const data = await load();
      attempts = 0;
      hasData = true;
      onData(data);
      onStatus('live');
      inflight = false;
      schedule(POLL_MS);
    } catch (err) {
      attempts += 1;
      inflight = false;
      onStatus(hasData ? 'stale' : 'error', err);
      schedule(backoffDelay(attempts));
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clear(); onStatus('paused'); }
    else if (!stopped) { onStatus(hasData ? 'live' : 'loading'); tick(); }
  });

  return { start: tick, stop() { stopped = true; clear(); } };
}

export const loadTrending = (url) => async () => parsePools(await getJSON(url));
export const loadOwnPair = (url) => async () => {
  const p = pickOwnPair(await getJSON(url));
  if (!p) throw new Error('no pair');
  return p;
};
