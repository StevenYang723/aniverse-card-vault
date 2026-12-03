const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const dist = path.join(__dirname, '..', 'dist');
const game = vm.createContext({ crypto: webcrypto });
for (const file of ['catalog.js', 'series-keys.js', 'engine.js']) {
  vm.runInContext(fs.readFileSync(path.join(dist, file), 'utf8'), game);
}
const model = vm.runInContext('({tiers,roster,pools,tierChances,initialState,recordDraw,drawPacks,levelOf,dailyStock,buyDaily,shopDay,migrateEconomy,claimPack,nextPackClaim,packCount,redeemGift,exchangeThemePacks,exchangeSpPacks,stoneBalance})', game);

test('level 58 matches the reference and every pool improves its rare-drop tail', () => {
  const rates = model.tierChances(model.roster, 58);
  assert.deepEqual(Array.from(rates, rate => (rate * 100).toFixed(4)),
    ['63.5932', '30.3733', '5.4619', '0.5217', '0.0498', '0.0001']);
  for (const pool of model.pools.values()) {
    let previous = model.tierChances(pool, 1);
    for (const level of [2, 57, 58, 59, 100, 1000]) {
      const odds = model.tierChances(pool, level);
      assert(Math.abs(odds.reduce((a, b) => a + b) - 1) < 1e-12);
      for (let i = 1; i < odds.length; i++) {
        const tail = probs => probs.slice(i).reduce((a, b) => a + b);
        assert(tail(odds) + 1e-12 >= tail(previous));
      }
      previous = odds;
    }
  }
});

test('upgrades, duplicate currency and collection ownership use the final edition', () => {
  const state = model.initialState();
  state.xp = 9;
  const base = model.roster.find(c => c.rank === 'N');
  const first = model.recordDraw(state, 'base', base.id);
  assert.equal(first.packsAwarded, 5);
  assert.equal(state.packs.base, 14);
  assert.equal(model.recordDraw(state, 'base', base.id + ':sp').stones, 0);
  assert.equal(model.recordDraw(state, 'base', base.id + ':sp').stones, 6);
  assert.equal(state.xp, 22);
  assert.equal(state.packs.base, 17);
  assert.equal(state.duplicates, 1);
  assert.throws(() => model.drawPacks(state, 'base', 18));
  assert.equal(state.opens, 3);
});

test('the next pack in a batch uses the level earned by the previous pack', () => {
  const state = model.initialState();
  state.xp = 9;
  const oddsAt1 = model.tierChances(model.roster, 1)[0];
  const oddsAt2 = model.tierChances(model.roster, 2)[0];
  const between = Math.floor((oddsAt1 + oddsAt2) * 500000000);
  let calls = 0;
  game.crypto = { getRandomValues: values => values.fill(calls++ % 2 === 0 ? between : 0) };
  try {
    const draws = model.drawPacks(state, 'base', 2);
    assert.deepEqual(Array.from(draws, draw => draw.xp), [1, 2]);
    assert.equal(state.packs.base, 13);
  } finally {
    game.crypto = webcrypto;
  }
});

test('daily exchange changes only the wallet and collection and rejects stale offers', () => {
  const state = model.initialState();
  state.stones = 21;
  const day = model.shopDay();
  const today = model.dailyStock(day);
  const tomorrow = model.dailyStock(day + 1);
  for (const [i, item] of today.entries()) {
    assert.equal(item.price, i + 1);
    assert.equal(item.rank, model.tiers[i]);
    assert.notEqual(item.id, tomorrow[i].id);
    assert.throws(() => model.buyDaily(state, item.id, day - 1));
    model.buyDaily(state, item.id, day);
    assert.throws(() => model.buyDaily(state, item.id, day));
  }
  assert.equal(state.stones, 0);
  assert.equal(Object.keys(state.cards).length, 6);
  assert.equal(state.xp, 0);
  assert.equal(state.opens, 0);
});

test('legacy rewards migrate once and gifts do not count as draws', () => {
  const state = model.initialState();
  delete state.xp;
  state.opens = 10;
  state.chestLevel = 1;
  const id = model.roster.find(c => c.rank === 'R').id;
  state.cards[id] = { at: 123, times: 11 };
  state.gifts[id] = true;
  state.packs['ip:BanG Dream!'] = 4;
  model.migrateEconomy(state);
  model.migrateEconomy(state);
  assert.equal(state.xp, 20);
  assert.equal(state.packs.base, 19);
  assert.equal(state.packs['ip:梦想协奏曲！'], 4);
});


test('only standard packs refill hourly, including existing saves', () => {
  const s = model.initialState();
  const now = 8000000;
  s.claims.base = now - 3599999;
  assert.throws(() => model.claimPack(s, 'base', now));
  assert.equal(model.claimPack(s, 'base', now + 1), 10);
  assert.equal(s.packs.base, 20);
  for (const k of ['动漫', 'ip:' + model.roster[0].work, 'invalid']) {
    assert.throws(() => model.claimPack(s, k, now));
  }
});

test('theme exchanges spend one standard pack per pack received and leave other currencies alone', () => {
  const s = model.initialState();
  const series = 'ip:' + model.roster[0].work;
  s.claims['动漫'] = Date.now();
  model.exchangeThemePacks(s, '动漫', 3);
  assert.equal(s.packs.base, 7);
  assert.equal(s.packs['动漫'], 4);
  model.exchangeThemePacks(s, series, 7);
  assert.equal(s.packs.base, 0);
  assert.equal(s.packs[series], 7);
  const snapshot = JSON.stringify(s);
  for (const count of [1, 0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => model.exchangeThemePacks(s, series, count));
  }
  for (const k of ['base', 'invalid']) assert.throws(() => model.exchangeThemePacks(s, k, 1));
  assert.equal(JSON.stringify(s), snapshot);
  assert.equal(s.xp + s.stones + s.opens, 0);
  model.redeemGift(s, '1145141919810');
  model.exchangeThemePacks(s, series, 10);
  assert.equal(model.packCount(s, series), Infinity);
  assert.equal(s.packs.base, 0);
});

test('unlimited packs persist for all pools and redemption is idempotent', () => {
  const s = model.initialState();
  delete s.unlimitedPacks;
  s.packs.base = 0;
  assert.throws(() => model.drawPacks(s, 'base', 1));
  assert.throws(() => model.redeemGift(s, '114514191981'));
  assert(!s.unlimitedPacks);
  assert.equal(model.redeemGift(s, ' 1145141919810 ').already, false);
  assert.equal(model.redeemGift(s, '1145141919810').already, true);
  const saved = JSON.parse(JSON.stringify(s));
  for (const k of ['base', '动漫', 'ip:' + model.roster[0].work]) {
    assert.equal(model.packCount(saved, k), Infinity);
    assert.equal(model.drawPacks(saved, k, 5).length, 5);
    assert.equal(model.packCount(saved, k), Infinity);
  }
  assert.equal(saved.opens, 15);
  assert(saved.xp >= 15);
  assert.throws(() => model.drawPacks(saved, 'invalid', 1));
  const fresh = model.initialState();
  const id = model.roster[0].id;
  assert.equal(model.redeemGift(fresh, 'NEXUS-' + id).id, id);
  assert.throws(() => model.redeemGift(fresh, 'NEXUS-' + id));
  assert(!fresh.unlimitedPacks);
});

test('SP packs cost 1000 stones each and every edition belongs to the chosen series', () => {
  for (const [key, pool] of model.pools) {
    if (!key.startsWith('ip:')) continue;
    const kind = 'sp:' + key.slice(3);
    const state = model.initialState();
    state.stones = 10000;
    model.exchangeSpPacks(state, kind, 10);
    assert.equal(state.stones, 0);
    assert.equal(state.packs.base, 10);
    assert.equal(state.packs[kind], 10);
    assert.equal(state.opens, 0);
    const allowed = new Set(pool.map(c => c.id + ':sp'));
    const results = model.drawPacks(state, kind, 10);
    assert.equal(results.length, 10);
    assert(results.every(r => allowed.has(r.id) && r.xp === 6 && r.stones === (r.duplicate ? 6 : 0)));
    assert.equal(state.xp, 60);
    assert.equal(state.packs[kind], 0);
    assert.throws(() => model.drawPacks(state, kind, 1));
  }
});

test('an unaffordable or invalid guaranteed pack exchange never changes the wallet or inventory', () => {
  const state = model.initialState(), kind = 'sp:' + model.roster[0].work;
  state.stones = 999;
  const before = JSON.stringify(state);
  assert.throws(() => model.exchangeSpPacks(state, kind, 1), /祈愿石不足/);
  for (const quantity of [-1, 0, .5, Infinity, Number.MAX_SAFE_INTEGER])
    assert.throws(() => model.exchangeSpPacks(state, kind, quantity));
  for (const wrong of ['sp:invalid', 'base', '动漫', 'ip:' + model.roster[0].work])
    assert.throws(() => model.exchangeSpPacks(state, wrong, 1));
  assert.throws(() => model.exchangeThemePacks(state, kind, 1));
  assert.equal(JSON.stringify(state), before);
});

test('the gift unlocks both currencies for new and previously redeemed saves', () => {
  const kind = 'sp:' + model.roster[0].work;
  for (const previouslyRedeemed of [false, true]) {
    const state = model.initialState();
    state.unlimitedPacks = previouslyRedeemed;
    if (!previouslyRedeemed) model.redeemGift(state, '1145141919810');
    const saved = JSON.parse(JSON.stringify(state));
    assert.equal(model.stoneBalance(saved), Infinity);
    model.exchangeSpPacks(saved, kind, 1);
    model.buyDaily(saved, model.dailyStock(model.shopDay())[0].id, model.shopDay());
    assert.equal(model.stoneBalance(saved), Infinity);
    assert.equal(saved.stones, 0);
    assert.equal(model.packCount(saved, kind), Infinity);
    assert(model.drawPacks(saved, kind, 10).every(r => r.id.endsWith(':sp')));
    assert.equal(model.stoneBalance(JSON.parse(JSON.stringify(saved))), Infinity);
  }
});
