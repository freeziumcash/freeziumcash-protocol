import assert from 'node:assert/strict';
import { isAddress, caGate, linkGate, ownPairUrl } from '../src/js/register.js';
import { parsePools, pickOwnPair, dedupe, backoffDelay } from '../src/js/market.js';

const A = '0x063f7cc5339f92a5fd7baf3d22233044fda1f327';
// gate: never blanket-reject 0x
assert.ok(isAddress(A)); assert.ok(isAddress(A.toUpperCase().replace('0X', '0x')));
assert.ok(!isAddress('0x123')); assert.ok(!isAddress('')); assert.ok(!isAddress(null));
assert.equal(caGate({ state: 'absent', value: null }).branch, 'absent');
assert.equal(caGate({ state: 'stated', value: A }).branch, 'stated');
assert.equal(caGate({ state: 'stated', value: '0xnope' }).branch, 'absent');
assert.equal(caGate({ state: 'unconfirmed', value: A }).branch, 'unconfirmed');
// links: no href unless stated, handle derived from URL
assert.deepEqual(linkGate({ state: 'absent', url: null }), { href: null, handle: null });
assert.deepEqual(linkGate({ state: 'unconfirmed', url: 'https://x.com/a' }), { href: null, handle: null });
assert.equal(linkGate({ state: 'stated', url: 'https://x.com/freezium' }).handle, '@freezium');
assert.equal(linkGate({ state: 'stated', url: 'javascript:alert(1)' }).href, null);
assert.equal(ownPairUrl(A), 'https://api.dexscreener.com/token-pairs/v1/elysium/' + A);
// market parse + sort + dedupe
const json = { data: [
  { id: 'p1', attributes: { name: 'AAA / HYPE', base_token_price_usd: '1.5', price_change_percentage: { h24: '3' }, volume_usd: { h24: '10' }, reserve_in_usd: '99' }, relationships: { base_token: { data: { id: 'elysium_' + A } } } },
  { id: 'p2', attributes: { name: 'BBB / HYPE', volume_usd: { h24: '500' } }, relationships: { base_token: { data: { id: 'elysium_0xabc' } } } },
], included: [{ id: 'elysium_' + A, type: 'token', attributes: { address: A, symbol: 'AAA', name: 'Aaa', image_url: 'https://x/y.png' } }] };
const rows = parsePools(json);
assert.equal(rows[0].key, 'p2'); assert.equal(rows[1].symbol, 'AAA'); assert.equal(rows[1].price, 1.5);
assert.equal(dedupe(rows, A.toUpperCase().replace('0X', '0x')).length, 1);
// own pair: pairs[0], both response shapes
const pr = { priceUsd: '0.5', priceChange: { h24: -2 }, volume: { h24: 7 }, liquidity: { usd: 9 } };
assert.equal(pickOwnPair([pr, { priceUsd: '9' }]).price, 0.5);
assert.equal(pickOwnPair({ pairs: [pr] }).liquidity, 9);
assert.equal(pickOwnPair([]), null);
// backoff doubles, capped
assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(backoffDelay), [2000, 4000, 8000, 16000, 32000, 60000, 60000]);
console.log('logic tests passed');
