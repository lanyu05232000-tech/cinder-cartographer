// Cinder Cartographer — pure game engine. No DOM, no timers: every function
// mutates a plain run/battle object and returns animation events for the UI.
// The same code drives the browser game and the headless balance simulator.
import { makeRng, next, int, pick, chance, shuffle, weighted } from './rng.js';
import { HEROES, CARDS, CARD_POOL, RELICS, RELIC_POOL, POTIONS, POTION_POOL, ENEMIES, ENCOUNTERS, EVENTS } from './data.js';

let uidCounter = 1;
export const cardDef = (inst) => CARDS[inst.id];
export function cardView(inst) {
  const d = CARDS[inst.id];
  if (!inst.up) return d;
  return { ...d, ...(d.up || {}), up: d.up };
}
export const makeCard = (id, up = false) => ({ id, up, uid: uidCounter++ });
export const hasRelic = (run, id) => run.relics.includes(id);

// ---------------------------------------------------------------- map ----
export const MAP_ROWS = 13; // rows 0..11 plus boss row 12
function generateMap(rng) {
  const rows = [];
  for (let r = 0; r < MAP_ROWS - 1; r++) {
    const width = r === 0 ? 3 : int(rng, 2, 4);
    const row = [];
    for (let i = 0; i < width; i++) row.push({ row: r, idx: i, type: 'battle', next: [], x: width === 1 ? 0.5 : i / (width - 1) });
    rows.push(row);
  }
  rows.push([{ row: MAP_ROWS - 1, idx: 0, type: 'boss', next: [], x: 0.5 }]);
  // Edges: each node links to 1-2 nearest nodes in the next row; then repair
  // orphans so every node is reachable and the boss is always reachable.
  for (let r = 0; r < MAP_ROWS - 1; r++) {
    const cur = rows[r], nxt = rows[r + 1];
    for (const node of cur) {
      const sorted = [...nxt].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].idx);
      if (sorted[1] && chance(rng, 0.45)) node.next.push(sorted[1].idx);
      node.next = [...new Set(node.next)].sort((a, b) => a - b);
    }
    for (const node of nxt) {
      if (!cur.some((c) => c.next.includes(node.idx))) {
        const nearest = [...cur].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x))[0];
        nearest.next = [...new Set([...nearest.next, node.idx])].sort((a, b) => a - b);
      }
    }
  }
  // Node types with pacing rules.
  for (let r = 0; r < MAP_ROWS - 1; r++) {
    for (const node of rows[r]) {
      if (r === 0) node.type = 'battle';
      else if (r === MAP_ROWS - 2) node.type = 'rest'; // breather before the boss
      else if (r === 6 && node.idx === 0) node.type = 'treasure';
      else {
        node.type = weighted(rng, [
          ['battle', 46], ['event', 16], ['rest', 12], ['shop', 10],
          ['elite', r >= 3 ? 13 : 0], ['treasure', 3],
        ]);
      }
    }
    // Guarantee at least one shop and one rest in the middle stretch.
    if (r === 4 && !rows[r].some((n) => n.type === 'shop')) rows[r][0].type = 'shop';
    if (r === 8 && !rows[r].some((n) => n.type === 'rest')) rows[r][rows[r].length - 1].type = 'rest';
  }
  return rows;
}

// ---------------------------------------------------------------- run ----
export function newRun(seed, heroId = 'cartographer', difficulty = 'normal') {
  const rng = makeRng(seed);
  const hero = HEROES.find((h) => h.id === heroId) || HEROES[0];
  const hard = difficulty === 'ember';
  const run = {
    seed, rng, heroId: hero.id, difficulty,
    hp: hero.hp, maxHp: hero.hp, gold: hard ? 60 : 99,
    deck: hero.deck.map((id) => makeCard(id)),
    relics: [hero.relic], potions: [], potionSlots: 3,
    map: generateMap(rng), pos: null, floor: 0,
    visited: [], over: false, won: false, phoenixUsed: false,
    stats: { battles: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, damageTaken: 0, goldEarned: 0, turns: 0, potionsUsed: 0 },
    enemyHpMul: hard ? 1.12 : 1, enemyDmgAdd: hard ? 1 : 0,
  };
  return run;
}

export function availableNodes(run) {
  if (run.over) return [];
  if (!run.pos) return run.map[0];
  const cur = run.map[run.pos.row][run.pos.idx];
  return cur.next.map((i) => run.map[run.pos.row + 1][i]);
}

export function randomCardReward(rng, elite = false) {
  const rarity = elite
    ? weighted(rng, [['uncommon', 55], ['rare', 45]])
    : weighted(rng, [['common', 62], ['uncommon', 30], ['rare', 8]]);
  const pool = CARD_POOL.filter((id) => CARDS[id].rarity === rarity);
  return pick(rng, pool);
}
export function randomRelic(run) {
  const pool = RELIC_POOL.filter((id) => !run.relics.includes(id));
  return pool.length ? pick(run.rng, pool) : null;
}
export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return false;
  run.relics.push(id);
  const def = RELICS[id];
  if (def.maxHp) { run.maxHp += def.maxHp; run.hp += def.maxHp; }
  if (def.potionSlot) run.potionSlots += def.potionSlot;
  return true;
}
export function gainPotion(run, id) {
  if (run.potions.length >= run.potionSlots) return false;
  run.potions.push(id || pick(run.rng, POTION_POOL));
  return true;
}
export function heal(run, amt) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amt);
  return run.hp - before;
}
export function damagePlayer(run, amt, events, battle) {
  let remaining = amt;
  if (battle && battle.playerBlock > 0) {
    const blocked = Math.min(battle.playerBlock, remaining);
    battle.playerBlock -= blocked; remaining -= blocked;
    if (blocked) events.push({ t: 'blocked', amt: blocked });
  }
  if (remaining > 0) {
    run.hp -= remaining;
    run.stats.damageTaken += remaining;
    events.push({ t: 'playerDmg', amt: remaining });
    if (run.hp <= 0) {
      if (hasRelic(run, 'phoenixFeather') && !run.phoenixUsed) {
        run.phoenixUsed = true;
        run.hp = Math.ceil(run.maxHp * 0.3);
        events.push({ t: 'phoenix' });
      } else {
        run.hp = 0; run.over = true; run.won = false;
        events.push({ t: 'death' });
      }
    }
  }
  return remaining;
}

// ------------------------------------------------------------- battle ----
export function makeEnemy(run, defId) {
  const def = ENEMIES[defId];
  const hp = Math.round(int(run.rng, def.hp[0], def.hp[1]) * run.enemyHpMul);
  return {
    defId, name: def.name, glyph: def.glyph, color: def.color,
    hp, maxHp: hp, block: 0, moveIdx: int(run.rng, 0, def.moves.length - 1),
    status: { vuln: 0, weak: 0, poison: 0, str: 0 },
    intent: null, phase: 1, dead: false, elite: !!def.elite, boss: !!def.boss,
  };
}
export function chooseIntent(run, enemy) {
  const def = ENEMIES[enemy.defId];
  const moves = enemy.phase === 2 && def.enragedMoves ? def.enragedMoves : def.moves;
  enemy.intent = moves[enemy.moveIdx % moves.length];
  enemy.moveIdx++;
}
export function intentText(enemy) {
  const m = enemy.intent;
  if (!m) return '';
  const parts = [];
  if (m.dmg) {
    let d = m.dmg + enemy.status.str;
    if (enemy.status.weak > 0) d = Math.floor(d * 0.75);
    parts.push(`${d}${m.hits > 1 ? '×' + m.hits : ''}`);
  }
  if (m.block) parts.push(`Block ${m.block}`);
  if (m.str) parts.push(`+${m.str} Str`);
  if (m.heal) parts.push(`+${m.heal} HP`);
  if (m.weak) parts.push(`Weak ${m.weak}`);
  if (m.vuln) parts.push(`Vuln ${m.vuln}`);
  if (m.frail) parts.push(`Frail ${m.frail}`);
  if (m.poison) parts.push(`Poison ${m.poison}`);
  if (m.addCard) parts.push('adds ' + CARDS[m.addCard].name);
  return parts.join(' · ');
}

export function startBattle(run, kind) { // kind: battle | elite | boss
  const row = run.pos ? run.pos.row : 0;
  const tier = kind !== 'battle' ? kind : row <= 3 ? 'early' : row <= 7 ? 'mid' : 'late';
  const group = pick(run.rng, ENCOUNTERS[tier]);
  const battle = {
    kind, enemies: group.map((id) => makeEnemy(run, id)),
    drawPile: shuffle(run.rng, run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhaustPile: [],
    energy: 0, maxEnergy: HEROES.find((h) => h.id === run.heroId).energy,
    playerBlock: 0, turn: 0, over: false, won: false, echoUsed: false,
    pStatus: { str: 0, dex: 0, weak: 0, vuln: 0, frail: 0, poison: 0, thorns: 0, regen: 0 },
    powers: {}, log: [], drawPenalty: 0,
  };
  // Innate cards start in hand.
  const innate = battle.drawPile.filter((c) => cardView(c).innate);
  battle.drawPile = battle.drawPile.filter((c) => !cardView(c).innate);
  battle.hand.push(...innate);
  // Relic / passive openings.
  if (hasRelic(run, 'brassCompass')) battle.playerBlock += 4;
  if (hasRelic(run, 'ashenVial') && battle.enemies[0]) battle.enemies[0].status.poison += 3;
  if (hasRelic(run, 'warInk')) battle.pStatus.str += 1;
  if (hasRelic(run, 'paddedCoat')) battle.pStatus.dex += 1;
  if (hasRelic(run, 'thornBrooch')) battle.pStatus.thorns += 3;
  if (hasRelic(run, 'warDrum') && kind !== 'battle') for (const e of battle.enemies) e.status.vuln += 2;
  for (const e of battle.enemies) chooseIntent(run, e);
  run.stats.battles++;
  if (kind === 'elite') run.stats.elites++;
  return battle;
}

export function drawCards(run, battle, n, events) {
  for (let i = 0; i < n; i++) {
    if (battle.hand.length >= 10) { events.push({ t: 'handFull' }); break; }
    if (!battle.drawPile.length) {
      if (!battle.discard.length) break;
      battle.drawPile = shuffle(run.rng, battle.discard);
      battle.discard = [];
      events.push({ t: 'reshuffle' });
    }
    battle.hand.push(battle.drawPile.pop());
  }
}

export function startPlayerTurn(run, battle, events = []) {
  battle.turn++;
  run.stats.turns++;
  battle.echoUsed = false;
  // Block expiry (relics/powers may retain some).
  if (battle.turn > 1) {
    if (battle.powers.stoneSkin) { /* keep all */ }
    else if (hasRelic(run, 'ironBookmark')) battle.playerBlock = Math.min(battle.playerBlock, 8);
    else battle.playerBlock = 0;
  }
  // Poison ticks on enemies at the start of your turn.
  for (const e of battle.enemies) {
    if (!e.dead && e.status.poison > 0) {
      damageEnemy(run, battle, e, e.status.poison, events, true);
      e.status.poison = Math.max(0, e.status.poison - 1);
    }
  }
  if (battle.pStatus.poison > 0 && !run.over) {
    damagePlayer(run, battle.pStatus.poison, events, null);
    battle.pStatus.poison = Math.max(0, battle.pStatus.poison - 1);
  }
  if (battle.pStatus.regen > 0) { heal(run, battle.pStatus.regen); battle.pStatus.regen--; }
  if (battle.powers.emberHeart) battle.pStatus.str += battle.powers.emberHeart;
  if (battle.powers.livingAtlas) battle.playerBlock += 4 * battle.powers.livingAtlas;
  battle.energy = battle.maxEnergy;
  if (battle.turn === 1 && hasRelic(run, 'bottledFlame')) battle.energy += 1;
  let draw = 5 - battle.drawPenalty;
  battle.drawPenalty = 0;
  if (battle.turn === 1 && hasRelic(run, 'surveyorsKit')) draw += 1;
  if (battle.powers.livingAtlas) draw += battle.powers.livingAtlas;
  drawCards(run, battle, Math.max(0, draw), events);
  checkBattleEnd(run, battle, events);
  return events;
}

export function damageEnemy(run, battle, enemy, raw, events, ignoreBlock = false) {
  if (enemy.dead) return 0;
  let amt = raw;
  if (!ignoreBlock && enemy.status.vuln > 0) amt = Math.floor(amt * 1.5);
  let remaining = amt;
  if (!ignoreBlock && enemy.block > 0) {
    const blocked = Math.min(enemy.block, remaining);
    enemy.block -= blocked; remaining -= blocked;
    if (blocked) events.push({ t: 'enemyBlocked', enemy: battle.enemies.indexOf(enemy), amt: blocked });
  }
  if (remaining > 0) {
    enemy.hp -= remaining;
    run.stats.damageDealt += remaining;
    events.push({ t: 'enemyDmg', enemy: battle.enemies.indexOf(enemy), amt: remaining });
  }
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.hp = 0; enemy.dead = true;
    events.push({ t: 'enemyDeath', enemy: battle.enemies.indexOf(enemy), name: enemy.name });
  } else if (enemy.boss && enemy.phase === 1 && enemy.hp <= enemy.maxHp / 2) {
    enemy.phase = 2;
    enemy.status.str += 2;
    events.push({ t: 'bossEnrage', name: enemy.name });
    chooseIntent(run, enemy);
  }
  return remaining;
}

function applyOps(run, battle, inst, target, events, xValue) {
  const view = cardView(inst);
  const alive = () => battle.enemies.filter((e) => !e.dead);
  const tgt = () => (target != null && battle.enemies[target] && !battle.enemies[target].dead)
    ? battle.enemies[target] : alive()[0];
  const atk = (base) => {
    let d = base + battle.pStatus.str;
    if (battle.pStatus.weak > 0) d = Math.floor(d * 0.75);
    return Math.max(0, d);
  };
  const poisonBonus = hasRelic(run, 'venomRing') ? 1 : 0;
  for (const op of view.ops) {
    const [kind, a, b] = op;
    switch (kind) {
      case 'dmg': if (tgt()) damageEnemy(run, battle, tgt(), atk(a), events); break;
      case 'hits': for (let i = 0; i < b; i++) if (tgt()) damageEnemy(run, battle, tgt(), atk(a), events); break;
      case 'dmgAll': for (const e of alive()) damageEnemy(run, battle, e, atk(a), events); break;
      case 'wildfire': for (let i = 0; i < xValue; i++) for (const e of alive()) damageEnemy(run, battle, e, atk(a), events); break;
      case 'block': {
        let blk = a + battle.pStatus.dex;
        if (battle.pStatus.frail > 0) blk = Math.floor(blk * 0.75);
        battle.playerBlock += Math.max(0, blk);
        events.push({ t: 'gainBlock', amt: Math.max(0, blk) });
        break; }
      case 'draw': drawCards(run, battle, a, events); break;
      case 'energy': battle.energy += a; events.push({ t: 'gainEnergy', amt: a }); break;
      case 'heal': events.push({ t: 'heal', amt: heal(run, a) }); break;
      case 'vuln': if (tgt()) tgt().status.vuln += a; break;
      case 'weak': if (tgt()) tgt().status.weak += a; break;
      case 'weakAll': for (const e of alive()) e.status.weak += a; break;
      case 'poison': if (tgt()) tgt().status.poison += a + poisonBonus; break;
      case 'poisonAll': for (const e of alive()) e.status.poison += a + poisonBonus; break;
      case 'doublePoison': for (const e of alive()) e.status.poison *= 2; break;
      case 'str': battle.pStatus.str += a; break;
      case 'dex': battle.pStatus.dex += a; break;
      case 'thorns': battle.pStatus.thorns += a; break;
      case 'regen': battle.pStatus.regen += a; break;
      case 'selfDmg': damagePlayer(run, a, events, null); break;
      case 'gold': run.gold += a; run.stats.goldEarned += a; events.push({ t: 'gold', amt: a }); break;
      case 'maxHp': run.maxHp += a; run.hp += a; break;
      case 'cleanse': battle.pStatus.weak = 0; battle.pStatus.vuln = 0; battle.pStatus.frail = 0; battle.pStatus.poison = 0; break;
      case 'blockDmg': if (tgt()) damageEnemy(run, battle, tgt(), atk(battle.playerBlock), events); break;
      case 'venomDmg': if (tgt()) damageEnemy(run, battle, tgt(), atk(tgt().status.poison * (a || 2)), events); break;
      case 'ifPoisoned': if (tgt() && tgt().status.poison > 0) damageEnemy(run, battle, tgt(), atk(a), events); break;
      case 'discardDraw': {
        const n = battle.hand.length;
        battle.discard.push(...battle.hand.splice(0));
        drawCards(run, battle, n + 1, events);
        break; }
      case 'secondWind': {
        const n = battle.hand.length;
        battle.exhaustPile.push(...battle.hand.splice(0));
        battle.playerBlock += a * n;
        events.push({ t: 'gainBlock', amt: a * n });
        break; }
      case 'upgradeHand': for (const c of battle.hand) c.up = true; break;
      case 'addCard': battle.hand.push(makeCard(a)); break;
      case 'power': battle.powers[a] = (battle.powers[a] || 0) + b; events.push({ t: 'power', id: a }); break;
      case 'drawIfKill': if (target != null && battle.enemies[target] && battle.enemies[target].dead) { battle.energy += 2; drawCards(run, battle, a, events); } break;
      default: break;
    }
    if (run.over) break;
  }
}

export function canPlay(run, battle, handIdx) {
  const inst = battle.hand[handIdx];
  if (!inst || battle.over) return false;
  const view = cardView(inst);
  if (view.unplayable) return false;
  if (view.cost === 'X') return battle.energy > 0;
  return battle.energy >= view.cost;
}

export function playCard(run, battle, handIdx, target = null) {
  const events = [];
  if (!canPlay(run, battle, handIdx)) return events;
  const inst = battle.hand[handIdx];
  const view = cardView(inst);
  let xValue = 0;
  if (view.cost === 'X') { xValue = battle.energy; battle.energy = 0; }
  else battle.energy -= view.cost;
  battle.hand.splice(handIdx, 1);
  run.stats.cardsPlayed++;
  events.push({ t: 'playCard', name: view.name, cardType: view.type });
  const echo = battle.powers.echo && view.type === 'attack' && !battle.echoUsed;
  applyOps(run, battle, inst, target, events, xValue);
  if (echo && !run.over) { battle.echoUsed = true; events.push({ t: 'echo' }); applyOps(run, battle, inst, target, events, xValue); }
  if (view.exhaust || view.type === 'power') battle.exhaustPile.push(inst);
  else battle.discard.push(inst);
  checkBattleEnd(run, battle, events);
  return events;
}

export function usePotion(run, battle, potionIdx, target = null) {
  const events = [];
  const id = run.potions[potionIdx];
  if (!id || battle.over) return events;
  run.potions.splice(potionIdx, 1);
  run.stats.potionsUsed++;
  events.push({ t: 'potion', name: POTIONS[id].name });
  const alive = battle.enemies.filter((e) => !e.dead);
  const tgt = (target != null && battle.enemies[target] && !battle.enemies[target].dead) ? battle.enemies[target] : alive[0];
  if (id === 'fireFlask' && tgt) damageEnemy(run, battle, tgt, 20, events);
  else if (id === 'venomFlask' && tgt) tgt.status.poison += 10;
  else if (id === 'blockTonic') battle.playerBlock += 14;
  else if (id === 'energyDraught') battle.energy += 2;
  else if (id === 'swiftElixir') drawCards(run, battle, 3, events);
  else if (id === 'mendingSalve') events.push({ t: 'heal', amt: heal(run, 14) });
  else if (id === 'strengthBrew') battle.pStatus.str += 2;
  checkBattleEnd(run, battle, events);
  return events;
}

function checkBattleEnd(run, battle, events) {
  if (battle.over) return;
  if (run.over) { battle.over = true; battle.won = false; return; }
  if (battle.enemies.every((e) => e.dead)) {
    battle.over = true; battle.won = true;
    events.push({ t: 'battleWon', kind: battle.kind });
    if (hasRelic(run, 'emberLocket')) events.push({ t: 'heal', amt: heal(run, 5) });
    if (battle.kind === 'boss') { run.over = true; run.won = true; events.push({ t: 'runWon' }); }
  }
}

export function endTurn(run, battle) {
  const events = [];
  if (battle.over) return events;
  // End-of-turn hand handling: Ethereal exhausts, Retain stays, rest discard.
  const keep = [];
  for (const inst of battle.hand) {
    const view = cardView(inst);
    if (inst.id === 'dread') battle.drawPenalty += 1;
    if (view.ethereal) battle.exhaustPile.push(inst);
    else if (view.retain) keep.push(inst);
    else battle.discard.push(inst);
  }
  battle.hand = keep;
  // Enemies act.
  for (const enemy of battle.enemies) {
    if (enemy.dead || run.over) continue;
    enemy.block = 0;
    const m = enemy.intent;
    events.push({ t: 'enemyAct', enemy: battle.enemies.indexOf(enemy), name: enemy.name, kind: m.kind });
    if (m.block) enemy.block += m.block;
    if (m.str) enemy.status.str += m.str;
    if (m.heal) enemy.hp = Math.min(enemy.maxHp, enemy.hp + m.heal);
    if (m.dmg) {
      let d = m.dmg + enemy.status.str + run.enemyDmgAdd;
      if (enemy.status.weak > 0) d = Math.floor(d * 0.75);
      for (let i = 0; i < (m.hits || 1); i++) {
        let dealt = d;
        if (battle.pStatus.vuln > 0) dealt = Math.floor(dealt * 1.5);
        damagePlayer(run, dealt, events, battle);
        if (battle.pStatus.thorns > 0 && !enemy.dead) damageEnemy(run, battle, enemy, battle.pStatus.thorns, events, true);
        if (run.over) break;
      }
    }
    if (m.weak) battle.pStatus.weak += m.weak;
    if (m.vuln) battle.pStatus.vuln += m.vuln;
    if (m.frail) battle.pStatus.frail += m.frail;
    if (m.poison) battle.pStatus.poison += m.poison;
    if (m.addCard) { battle.discard.push(makeCard(m.addCard)); events.push({ t: 'statusAdded', name: CARDS[m.addCard].name }); }
    // Status decay at end of the enemy's turn.
    if (enemy.status.vuln > 0) enemy.status.vuln--;
    if (enemy.status.weak > 0) enemy.status.weak--;
    chooseIntent(run, enemy);
  }
  if (battle.pStatus.weak > 0) battle.pStatus.weak--;
  if (battle.pStatus.vuln > 0) battle.pStatus.vuln--;
  if (battle.pStatus.frail > 0) battle.pStatus.frail--;
  checkBattleEnd(run, battle, events);
  if (!battle.over && !run.over) startPlayerTurn(run, battle, events);
  return events;
}

export function battleRewards(run, battle) {
  const goldBase = battle.kind === 'boss' ? 0 : battle.kind === 'elite' ? int(run.rng, 32, 45) : int(run.rng, 14, 26);
  const gold = Math.round(goldBase * (hasRelic(run, 'gildedAbacus') ? 1.25 : 1));
  const choices = hasRelic(run, 'cartographersSeal') ? 4 : 3;
  const cards = [];
  while (cards.length < choices) {
    const id = randomCardReward(run.rng, battle.kind !== 'battle');
    if (!cards.includes(id)) cards.push(id);
  }
  return {
    gold, cards,
    relic: battle.kind === 'elite' ? randomRelic(run) : null,
    potion: chance(run.rng, battle.kind === 'elite' ? 0.7 : 0.35) ? pick(run.rng, POTION_POOL) : null,
  };
}
export function claimRewards(run, rewards, cardId) {
  run.gold += rewards.gold;
  run.stats.goldEarned += rewards.gold;
  if (cardId) run.deck.push(makeCard(cardId));
  if (rewards.relic) gainRelic(run, rewards.relic);
  let potionTaken = false;
  if (rewards.potion) potionTaken = gainPotion(run, rewards.potion);
  return { potionTaken };
}

// ------------------------------------------------------- other nodes ----
export function makeShop(run) {
  const cards = [];
  while (cards.length < 5) {
    const id = randomCardReward(run.rng, false);
    if (!cards.some((c) => c.id === id)) {
      const rarity = CARDS[id].rarity;
      cards.push({ id, price: rarity === 'rare' ? int(run.rng, 140, 175) : rarity === 'uncommon' ? int(run.rng, 70, 95) : int(run.rng, 42, 60), sold: false });
    }
  }
  const relicId = randomRelic(run);
  const potions = [];
  while (potions.length < 2) {
    const id = pick(run.rng, POTION_POOL);
    if (!potions.some((p) => p.id === id)) {
      potions.push({ id, price: Math.round(POTIONS[id].price * (hasRelic(run, 'luckyCoin') ? 0.5 : 1)), sold: false });
    }
  }
  return { cards, relic: relicId ? { id: relicId, price: int(run.rng, 150, 190), sold: false } : null, potions, removePrice: 75, removed: false };
}

export function restHealAmount(run) {
  return Math.floor(run.maxHp * 0.3) + (hasRelic(run, 'secondBreakfast') ? 15 : 0);
}

export function applyEventChoice(run, event, choiceIdx) {
  const choice = event.choices[choiceIdx];
  const out = { message: '', needsPick: null };
  if (choice.needsGold && run.gold < choice.needsGold) { out.message = 'Not enough gold.'; return out; }
  switch (choice.effect) {
    case 'nothing': out.message = 'You move on.'; break;
    case 'relicForGold': {
      run.gold -= 40;
      const id = randomRelic(run);
      if (id) { gainRelic(run, id); out.message = `The shrine accepts. You gain ${RELICS[id].name}.`; }
      else { run.gold += 40; out.message = 'The bowl is already full of your relics. It returns your gold.'; }
      break; }
    case 'upgradeRandom': {
      const pool = run.deck.filter((c) => !c.up && CARDS[c.id].rarity !== 'status');
      if (pool.length) { const c = pick(run.rng, pool); c.up = true; out.message = `${CARDS[c.id].name} is upgraded.`; }
      else out.message = 'Every page is already perfect.';
      break; }
    case 'healQuarter': out.message = `You heal ${heal(run, Math.floor(run.maxHp * 0.25))} HP.`; break;
    case 'heal10': out.message = `You heal ${heal(run, 10)} HP.`; break;
    case 'removeCard': out.needsPick = 'remove'; break;
    case 'upgradeChoice': out.needsPick = 'upgrade'; break;
    case 'removeForGold': out.needsPick = 'removeForGold'; break;
    case 'potion': {
      const id = pick(run.rng, POTION_POOL);
      out.message = gainPotion(run, id) ? `You bottle a ${POTIONS[id].name}.` : 'Your potion belt is full.';
      break; }
    case 'gamble': {
      run.gold -= 50;
      if (chance(run.rng, 0.5)) { run.gold += 120; out.message = 'Black glass lands face-up. +120 gold!'; }
      else out.message = 'The ash decides against you. -50 gold.';
      break; }
    case 'rareForHp': {
      const pool = CARD_POOL.filter((id) => CARDS[id].rarity === 'rare');
      const id = pick(run.rng, pool);
      run.deck.push(makeCard(id));
      const events = [];
      damagePlayer(run, 8, events, null);
      out.message = `Flames lick your sleeves (-8 HP) but you save ${CARDS[id].name}.`;
      break; }
    case 'duplicateRandom': {
      const pool = run.deck.filter((c) => CARDS[c.id].rarity !== 'status');
      const c = pick(run.rng, pool);
      run.deck.push(makeCard(c.id, c.up));
      out.message = `A second ${CARDS[c.id].name} joins your deck.`;
      break; }
    case 'maxHpForHp': {
      run.maxHp += 7;
      const events = [];
      damagePlayer(run, 5, events, null);
      out.message = 'Shards sing. +7 max HP, -5 HP.';
      break; }
    default: out.message = 'Nothing happens.';
  }
  return out;
}

export function pickEvent(run) { return pick(run.rng, EVENTS); }
export function treasureRelic(run) {
  const id = randomRelic(run);
  if (id) gainRelic(run, id);
  const gold = int(run.rng, 25, 45);
  run.gold += gold;
  return { relic: id, gold };
}
export function scoreRun(run) {
  const s = run.stats;
  return Math.max(0, Math.round(
    run.floor * 40 + s.battles * 15 + s.elites * 60 + (run.won ? 500 : 0)
    + run.hp * 2 + run.gold + run.deck.length * 3 + run.relics.length * 25,
  ));
}
export { next as _nextForTests };
