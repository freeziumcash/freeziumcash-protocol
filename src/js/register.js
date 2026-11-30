// Register: every external fact is exactly one record with a state of stated | absent | unconfirmed.
// Nothing else in the codebase hardcodes these facts. To announce one, edit only its record here.

export const register = {
  project: { state: 'stated', name: 'Freezium', domain: 'freezium.cash' },

  chain: {
    state: 'stated',
    name: 'Elysium',
    rpc: 'https://rpc.elysium.kinetiq.xyz',
    chainId: 99901,
    chainIdHex: '0x1863d',
    currency: 'HYPE',
    explorer: 'https://explorer.elysium.kinetiq.xyz',
  },

  // Contract address. State stays "absent" until the real address is announced.
  // Announce with: { state: 'stated', value: '0x...' }
  ca: { state: 'absent', value: null },

  // Social records store the URL; the handle is derived from it. No URL, no href.
  x: { state: 'absent', url: null },
  github: { state: 'absent', url: null },

  // Market follows this record only. Contract state has zero effect on it.
  marketSource: {
    state: 'stated',
    url: 'https://api.geckoterminal.com/api/v2/networks/elysium/trending_pools?include=base_token',
  },
  ownPairSource: {
    state: 'stated',
    template: 'https://api.dexscreener.com/token-pairs/v1/elysium/{CA}',
  },
};

// ---- gates --------------------------------------------------------------

// A 0x-prefixed value is never rejected on prefix alone: it is checked for exactly 40 hex digits.
export function isAddress(v) {
  return typeof v === 'string' && /^0x[0-9a-fA-F]{40}$/.test(v.trim());
}

/** Resolve the contract record into one of the two live branches (or unconfirmed). */
export function caGate(rec) {
  if (rec && rec.state === 'stated' && isAddress(rec.value)) {
    return { branch: 'stated', address: rec.value.trim() };
  }
  if (rec && rec.state === 'unconfirmed') return { branch: 'unconfirmed', address: null };
  return { branch: 'absent', address: null };
}

/** Resolve a social record. Handle is derived from the stored URL; href exists only when stated. */
export function linkGate(rec) {
  if (!rec || rec.state !== 'stated' || !rec.url) return { href: null, handle: null };
  try {
    const u = new URL(rec.url);
    if (u.protocol !== 'https:') return { href: null, handle: null };
    const seg = u.pathname.split('/').filter(Boolean)[0] || '';
    return { href: u.href, handle: seg ? '@' + seg : null };
  } catch {
    return { href: null, handle: null };
  }
}

export function ownPairUrl(address) {
  return register.ownPairSource.template.replace('{CA}', encodeURIComponent(address));
}
