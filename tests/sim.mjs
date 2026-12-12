// Headless checks: unit assertions on the engine plus full-run simulations
// with a greedy AI policy across many seeds (balance / winnability proof).
// Run: node tests/sim.mjs [runs]
import assert from 'node:assert';
import {
  newRun, availableNodes, startBattle, startPlayerTurn, playCard, endTurn,
  canPlay, battleRewards, claimRewards, makeShop, restHealAmount, heal,
  pickEvent, applyEventChoice, treasureRelic, cardView, makeCard, scoreRun,
} from '../game/src/engine.js';
import { CARDS, CARD_POOL, ENEMIES } from '../game/src/data.js';

let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

// ---- content sanity ----
ok(Object.keys(CARDS).length >= 40, 'at least 40 card definitions');
ok(CARD_POOL.length >= 30, 'at least 30 draftable cards');
for (const [id, c] of Object.entries(CARDS)) {
  ok(c.name && c.desc && c.glyph, `${id} has name/desc/glyph`);
  ok(['attack', 'skill', 'power', 'status'].includes(c.type), `${id} type valid`);
}
ok(Object.values(ENEMIES).filter((e) => e.elite).length === 3, '3 elites');
ok(Object.values(ENEMIES).filter((e) => e.boss).length === 1, '1 boss');

// ---- map reachability: boss reachable from every start, all nodes reachable ----
for (let seed = 1; seed <= 300; seed++) {
  const run = newRun(seed);
  const seen = new Set();
  const stack = run.map[0].map((n) => [0, n.idx]);
  while (stack.length) {
    const [r, i] = stack.pop();
    const key = r + ':' + i;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const j of run.map[r][i].next) stack.push([r + 1, j]);
  }
  const total = run.map.flat().length;
  ok(seen.size === total, `seed ${seed}: all ${total} map nodes reachable (saw ${seen.size})`);
  ok(run.map[12][0].type === 'boss', 'boss on final row');
  ok(run.map[11].every((n) => n.type === 'rest'), 'rest row before boss');
}

// ---- battle math: damage, block, vulnerable, weak, poison, deck cycling ----
{
  const run = newRun(42);
  run.pos = { row: 0, idx: 0 }; run.floor = 1;
  const battle = startBattle(run, 'battle');
  startPlayerTurn(run, battle);
  ok(battle.hand.length === 5, 'opening hand is 5');
  ok(battle.energy === 3, 'opening energy is 3');
  ok(battle.playerBlock === 4, 'cartographer passive: 4 starting block');
  // Force a known hand and verify exact arithmetic.
  battle.enemies.length = 1;
  const foe = battle.enemies[0];
  foe.hp = foe.maxHp = 100; foe.block = 0; foe.status = { vuln: 0, weak: 0, poison: 0, str: 0 };
  battle.hand = [makeCard('pinDown'), makeCard('inkSlash'), makeCard('wardSketch'), makeCard('venomDart')];
  battle.energy = 10;
  playCard(run, battle, 0, 0); // 5 dmg, +2 vuln
  ok(foe.hp === 95 && foe.status.vuln === 2, 'pin down: 5 dmg + 2 vulnerable');
  playCard(run, battle, 0, 0); // ink slash 6 * 1.5 = 9
  ok(foe.hp === 86, `vulnerable multiplies damage (hp=${foe.hp})`);
  const blockBefore = battle.playerBlock;
  playCard(run, battle, 0, null); // ward sketch +5 block
  ok(battle.playerBlock === blockBefore + 5, 'ward sketch adds 5 block');
  playCard(run, battle, 0, 0); // venom dart 3*1.5=4 dmg, +3 poison
  ok(foe.status.poison === 3, 'venom dart applies poison');
  const hpBeforeTick = foe.hp;
  foe.intent = { kind: 'defend', block: 0 };
  endTurn(run, battle); // poison ticks for 3 at next player turn start
  ok(foe.hp === hpBeforeTick - 3, `poison ticks (hp ${hpBeforeTick} -> ${foe.hp})`);
  ok(foe.status.poison === 2, 'poison decays by 1');
  ok(battle.turn === 2 && battle.energy === 3, 'turn 2 refills energy');
  // Deck cycling: draw pile + hand + discard + exhaust = deck size (minus status adds)
  const totalCards = battle.drawPile.length + battle.hand.length + battle.discard.length + battle.exhaustPile.length;
  ok(totalCards >= run.deck.length - 5, 'cards are conserved through cycling (forced hand replaced 5 drawn cards)');
}
// X-cost, unplayable, exhaust
{
  const run = newRun(7);
  run.pos = { row: 4, idx: 0 };
  const battle = startBattle(run, 'battle');
  startPlayerTurn(run, battle);
  battle.hand = [makeCard('wildfire'), makeCard('ashChoked'), makeCard('kindle')];
  battle.energy = 2;
  ok(canPlay(run, battle, 0), 'X-cost playable with energy');
  ok(!canPlay(run, battle, 1), 'status card unplayable');
  const hpSum = battle.enemies.reduce((s, e) => s + e.hp, 0);
  playCard(run, battle, 0, null);
  ok(battle.energy === 0, 'X-cost spends all energy');
  ok(battle.enemies.reduce((s, e) => s + e.hp, 0) < hpSum, 'wildfire dealt damage');
  battle.hand = [makeCard('kindle')];
  playCard(run, battle, 0, null);
  ok(battle.exhaustPile.some((c) => c.id === 'kindle'), 'exhaust card goes to exhaust pile');
  ok(battle.energy === 1, 'kindle grants energy');
}

// ---- greedy AI full-run simulation ----
function cardScore(inst) {
  const v = cardView(inst);
  if (v.unplayable) return -99;
  let s = 0;
  for (const [kind, a, b] of v.ops) {
    if (kind === 'dmg' || kind === 'dmgAll') s += a * (kind === 'dmgAll' ? 1.6 : 1);
    else if (kind === 'hits') s += a * b;
    else if (kind === 'block') s += a * 0.85;
    else if (kind === 'draw') s += a * 4;
    else if (kind === 'energy') s += a * 5;
    else if (kind === 'poison' || kind === 'poisonAll') s += a * 1.7;
    else if (kind === 'vuln' || kind === 'weak' || kind === 'weakAll') s += a * 3;
    else if (kind === 'str' || kind === 'dex') s += a * 6;
    else if (kind === 'heal') s += a * 0.9;
    else if (kind === 'power') s += 11;
    else if (kind === 'wildfire') s += 16;
    else if (kind === 'blockDmg' || kind === 'venomDmg') s += 11;
    else if (kind === 'selfDmg') s -= a;
    else s += 3;
  }
  const cost = v.cost === 'X' ? 2 : v.cost;
  return s / (cost + 0.6);
}
function aiBattle(run, battle) {
  let guard = 0;
  startPlayerTurn(run, battle);
  while (!battle.over && !run.over && guard++ < 300) {
    // Drink a fire flask at a nearly-dead enemy, heal when desperate.
    const flask = run.potions.indexOf('fireFlask');
    const weakest = battle.enemies.filter((e) => !e.dead).sort((a, b) => a.hp - b.hp)[0];
    if (flask >= 0 && weakest && weakest.hp <= 20 && battle.kind !== 'battle') {
      run.potions.splice(flask, 1); weakest.hp = 0; weakest.dead = true;
      if (battle.enemies.every((e) => e.dead)) { battle.over = true; battle.won = true; if (battle.kind === 'boss') { run.over = true; run.won = true; } break; }
    }
    let acted = true;
    while (acted && !battle.over && !run.over) {
      acted = false;
      const incoming = battle.enemies.filter((e) => !e.dead)
        .reduce((s, e) => s + (e.intent?.dmg ? (e.intent.dmg + e.status.str) * (e.intent.hits || 1) : 0), 0);
      let bestIdx = -1, bestScore = 0;
      battle.hand.forEach((inst, i) => {
        if (!canPlay(run, battle, i)) return;
        let s = cardScore(inst);
        const v = cardView(inst);
        if (v.type === 'skill' && incoming > battle.playerBlock) s += 4; // value block when threatened
        if (s > bestScore) { bestScore = s; bestIdx = i; }
      });
      if (bestIdx >= 0) {
        const target = battle.enemies.map((e, i) => [e, i]).filter(([e]) => !e.dead)
          .sort((a, b) => a[0].hp - b[0].hp)[0]?.[1] ?? null;
        playCard(run, battle, bestIdx, target);
        acted = true;
      }
    }
    if (!battle.over && !run.over) endTurn(run, battle);
  }
  return battle.won;
}
function aiRun(seed, heroId, difficulty) {
  const run = newRun(seed, heroId, difficulty);
  let guard = 0;
  while (!run.over && guard++ < 60) {
    const options = availableNodes(run);
    if (!options.length) break;
    const hpFrac = run.hp / run.maxHp;
    const pickNode = options.sort((a, b) => {
      const value = (n) => ({
        rest: hpFrac < 0.55 ? 50 : 12, shop: run.gold > 110 ? 30 : 8,
        elite: hpFrac > 0.7 && run.floor > 3 ? 26 : -20, treasure: 34,
        event: 20, battle: 18, boss: 100,
      }[n.type]);
      return value(b) - value(a);
    })[0];
    run.pos = { row: pickNode.row, idx: pickNode.idx };
    run.floor = pickNode.row + 1;
    run.visited.push({ row: pickNode.row, idx: pickNode.idx });
    if (['battle', 'elite', 'boss'].includes(pickNode.type)) {
      const battle = startBattle(run, pickNode.type);
      const won = aiBattle(run, battle);
      if (!won || run.over) break;
      const rewards = battleRewards(run, battle);
      const bestCard = rewards.cards.sort((a, b) => cardScore({ id: b, up: false }) - cardScore({ id: a, up: false }))[0];
      claimRewards(run, rewards, run.deck.length < 22 ? bestCard : null);
    } else if (pickNode.type === 'rest') {
      const upgradable = run.deck.find((c) => !c.up && CARDS[c.id].rarity !== 'status');
      if (hpFrac < 0.62 || !upgradable) heal(run, restHealAmount(run));
      else upgradable.up = true;
    } else if (pickNode.type === 'shop') {
      const shop = makeShop(run);
      for (const item of shop.cards) {
        if (run.gold >= item.price + 40 && cardScore({ id: item.id, up: false }) > 7) {
          run.gold -= item.price; run.deck.push(makeCard(item.id));
        }
      }
      if (shop.relic && run.gold >= shop.relic.price) {
        run.gold -= shop.relic.price;
        run.relics.push(shop.relic.id);
      }
      const strike = run.deck.findIndex((c) => c.id === 'inkSlash' && !c.up);
      if (run.gold >= shop.removePrice && strike >= 0 && run.deck.length > 12) {
        run.gold -= shop.removePrice; run.deck.splice(strike, 1);
      }
    } else if (pickNode.type === 'event') {
      const ev = pickEvent(run);
      const out = applyEventChoice(run, ev, 0);
      if (out.needsPick === 'remove') {
        const i = run.deck.findIndex((c) => c.id === 'inkSlash');
        if (i >= 0) run.deck.splice(i, 1);
      } else if (out.needsPick === 'upgrade') {
        const c = run.deck.find((x) => !x.up);
        if (c) c.up = true;
      } else if (out.needsPick === 'removeForGold') {
        run.deck.splice(0, 1); run.gold += 60;
      }
    } else if (pickNode.type === 'treasure') {
      treasureRelic(run);
    }
  }
  return run;
}

const RUNS = Number(process.argv[2] || 240);
for (const [hero, diff] of [['cartographer', 'normal'], ['pyre', 'normal'], ['cartographer', 'ember']]) {
  let wins = 0, floors = 0, scores = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    const run = aiRun(seed * 7919 + hero.length, hero, diff);
    if (run.won) wins++;
    floors += run.floor;
    scores += scoreRun(run);
    ok(run.floor >= 1 && run.floor <= 13, 'floor in range');
  }
  console.log(`${hero}/${diff}: win rate ${(wins / RUNS * 100).toFixed(1)}% (${wins}/${RUNS}), avg floor ${(floors / RUNS).toFixed(1)}, avg score ${Math.round(scores / RUNS)}`);
  if (diff === 'normal') ok(wins > 0, `${hero} can win on normal`);
}
console.log(`ALL CHECKS PASSED (${checks} assertions)`);
