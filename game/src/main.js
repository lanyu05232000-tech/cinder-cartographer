// Cinder Cartographer — controller: owns UI state, routes clicks/keys into
// the pure engine, plays sounds and floating combat text.
import {
  newRun, availableNodes, startBattle, startPlayerTurn, playCard, endTurn,
  usePotion, canPlay, battleRewards, claimRewards, makeShop, restHealAmount,
  heal, pickEvent, applyEventChoice, treasureRelic, scoreRun, gainRelic,
} from './engine.js';
import { CARDS, POTIONS } from './data.js';
import { cardView } from './engine.js';
import * as R from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { hashSeed } from './rng.js';
import { applyShot } from './shots.js';

const app = document.getElementById('app');
const statusEl = document.getElementById('status');
const state = {
  screen: 'title', run: null, battle: null, shop: null, event: null,
  eventMessage: '', rewards: null, treasure: null, pick: null,
  heroId: 'cartographer', difficulty: 'normal', seedText: '',
  selected: null, armedPotion: null, targeting: false, busy: false,
  log: '', banner: '', shake: false, deckOpen: false, muted: false,
  best: 0, score: 0,
};
try { state.best = Number(localStorage.getItem('cinder-cartographer-best') || 0); } catch { /* private mode */ }

function announce(msg) { statusEl.textContent = msg; }
function render() {
  let body = '';
  if (state.screen === 'title') body = R.titleHtml(state);
  else if (state.screen === 'map') body = R.mapHtml(state);
  else if (state.screen === 'battle') body = R.battleHtml(state);
  else if (state.screen === 'reward') body = R.rewardHtml(state);
  else if (state.screen === 'shop') body = R.shopHtml(state);
  else if (state.screen === 'rest') body = R.restHtml(state);
  else if (state.screen === 'event') body = R.eventHtml(state);
  else if (state.screen === 'treasure') body = R.treasureHtml(state);
  else if (state.screen === 'pick') body = R.pickCardHtml(state);
  else if (state.screen === 'end') body = R.endHtml(state);
  app.innerHTML = `${state.screen === 'title' ? '' : R.topBarHtml(state)}<div id="screen">${body}</div>${state.deckOpen && state.run ? R.deckOverlayHtml(state) : ''}`;
}

// ------------------------------------------------------------ floaters ----
function floater(text, color, anchorEl, size = 30) {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.color = color;
  el.style.fontSize = size + 'px';
  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 3, width: 0 };
  el.style.left = (rect.left + rect.width / 2 + (Math.random() * 44 - 22)) + 'px';
  el.style.top = (rect.top + 6) + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
const enemyEl = (i) => document.getElementById('enemy-' + i);
const playerEl = () => document.getElementById('playerPanel') || document.getElementById('energyOrb');

function playEvents(events) {
  let log = '';
  for (const ev of events) {
    switch (ev.t) {
      case 'playCard': sfx.card(); log = `You play ${ev.name}.`; break;
      case 'enemyDmg': sfx.hit(); floater('-' + ev.amt, '#ffb59a', enemyEl(ev.enemy), ev.amt >= 18 ? 42 : 30);
        enemyEl(ev.enemy)?.classList.add('hit'); break;
      case 'enemyBlocked': floater('🛡' + ev.amt, '#bfe0f5', enemyEl(ev.enemy), 22); sfx.block(); break;
      case 'enemyDeath': sfx.death(); log = `${ev.name} crumbles to ash!`; floater('SLAIN', '#e8c44d', enemyEl(ev.enemy), 26); break;
      case 'playerDmg': sfx.hurt(); state.shake = true; floater('-' + ev.amt, '#ff8f8f', playerEl(), 34); log = `You take ${ev.amt} damage.`; break;
      case 'blocked': floater('🛡' + ev.amt, '#bfe0f5', playerEl(), 22); sfx.block(); break;
      case 'gainBlock': if (ev.amt) floater('+' + ev.amt + ' Block', '#bfe0f5', playerEl(), 21); break;
      case 'heal': if (ev.amt) { sfx.heal(); floater('+' + ev.amt + ' HP', '#9fe8a8', playerEl(), 24); } break;
      case 'gold': sfx.gold(); floater('+' + ev.amt + ' gold', '#e8c44d', playerEl(), 21); break;
      case 'gainEnergy': floater('+' + ev.amt + ' Energy', '#f2a541', document.getElementById('energyOrb'), 21); break;
      case 'power': sfx.power(); log = 'A power takes hold.'; break;
      case 'echo': log = 'Echo Chamber repeats the attack!'; break;
      case 'potion': sfx.potion(); log = `You quaff the ${ev.name}.`; break;
      case 'statusAdded': log = `A ${ev.name} is shuffled into your discard pile.`; break;
      case 'bossEnrage': sfx.bigHit(); state.shake = true; log = `${ev.name} ENRAGES — the ledger opens to its final page!`; state.banner = 'ENRAGED'; break;
      case 'phoenix': sfx.heal(); log = 'The Phoenix Feather burns — you rise again!'; state.banner = 'REBORN'; break;
      case 'reshuffle': log = 'Discard pile shuffled into your draw pile.'; break;
      case 'battleWon': log = 'Victory!'; break;
      case 'death': log = 'You have fallen.'; break;
      case 'runWon': log = 'The Archivist is ash.'; break;
      default: break;
    }
  }
  if (log) { state.log = log; announce(log); }
  setTimeout(() => { state.shake = false; state.banner = ''; }, 1200);
}

// -------------------------------------------------------------- flow ----
function startRun(seed) {
  state.run = newRun(seed, state.heroId, state.difficulty);
  state.battle = null; state.selected = null; state.armedPotion = null;
  state.screen = 'map'; state.log = '';
  announce('A new climb begins. Choose your first road.');
  render();
}
function enterNode(node) {
  const run = state.run;
  run.pos = { row: node.row, idx: node.idx };
  run.floor = node.row + 1;
  run.visited.push({ row: node.row, idx: node.idx });
  state.selected = null; state.armedPotion = null; state.targeting = false;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    state.battle = startBattle(run, node.type);
    state.screen = 'battle';
    state.banner = node.type === 'boss' ? 'THE ASH ARCHIVIST' : node.type === 'elite' ? 'ELITE' : '';
    state.log = node.type === 'boss'
      ? 'The Ash Archivist opens the ledger to your name.'
      : `Floor ${run.floor}: ${state.battle.enemies.map((e) => e.name).join(' and ')} block the road.`;
    const events = startPlayerTurn(run, state.battle);
    render(); playEvents(events);
    setTimeout(() => { state.banner = ''; if (state.screen === 'battle') render(); }, 1250);
  } else if (node.type === 'shop') {
    state.shop = makeShop(run); state.screen = 'shop'; render();
  } else if (node.type === 'rest') {
    state.screen = 'rest'; render();
  } else if (node.type === 'event') {
    state.event = pickEvent(run); state.eventMessage = ''; state.screen = 'event'; render();
  } else if (node.type === 'treasure') {
    state.treasure = treasureRelic(run); sfx.gold(); state.screen = 'treasure'; render();
  }
}
function afterBattle() {
  const run = state.run;
  if (run.over) return finishRun();
  state.rewards = battleRewards(run, state.battle);
  state.screen = 'reward';
  sfx.win();
  render();
}
function finishRun() {
  const run = state.run;
  state.score = scoreRun(run);
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem('cinder-cartographer-best', String(state.best)); } catch { /* ignore */ }
  }
  state.screen = 'end';
  if (run.won) sfx.win(); else sfx.lose();
  announce(run.won ? 'You win the climb.' : 'The run ends.');
  render();
}
function leaveToMap() {
  state.battle = null; state.shop = null; state.event = null; state.rewards = null;
  state.selected = null; state.armedPotion = null; state.targeting = false;
  if (state.run.over) return finishRun();
  state.screen = 'map';
  render();
}
function resolveBattleIfOver() {
  if (state.battle && state.battle.over) {
    state.busy = true;
    setTimeout(() => { state.busy = false; afterBattle(); }, 850);
    return true;
  }
  return false;
}

// ------------------------------------------------------------ actions ----
function tryPlayCard(handIdx, targetIdx = null) {
  const { run, battle } = state;
  if (!battle || state.busy) return;
  const inst = battle.hand[handIdx];
  if (!inst) return;
  const view = cardView(inst);
  if (!canPlay(run, battle, handIdx)) {
    state.log = view.unplayable ? `${view.name} cannot be played.` : 'Not enough energy.';
    render(); return;
  }
  if (view.target === 'enemy' && targetIdx == null) {
    const alive = battle.enemies.filter((e) => !e.dead);
    if (alive.length === 1) targetIdx = battle.enemies.indexOf(alive[0]);
    else {
      state.selected = handIdx; state.targeting = true; state.armedPotion = null;
      state.log = `Choose a target for ${view.name} (Esc to cancel).`;
      sfx.select(); render(); return;
    }
  }
  state.selected = null; state.targeting = false;
  const events = playCard(run, battle, handIdx, targetIdx);
  render(); playEvents(events);
  if (!resolveBattleIfOver()) render();
}
function tryPotion(i, targetIdx = null) {
  const { run, battle } = state;
  if (!battle || state.busy || state.screen !== 'battle') return;
  const id = run.potions[i];
  if (!id) return;
  if (POTIONS[id].target === 'enemy' && targetIdx == null) {
    const alive = battle.enemies.filter((e) => !e.dead);
    if (alive.length === 1) targetIdx = battle.enemies.indexOf(alive[0]);
    else {
      state.armedPotion = i; state.targeting = true; state.selected = null;
      state.log = `Choose a target for the ${POTIONS[id].name} (Esc to cancel).`;
      render(); return;
    }
  }
  state.armedPotion = null; state.targeting = false;
  const events = usePotion(run, battle, i, targetIdx);
  render(); playEvents(events);
  if (!resolveBattleIfOver()) render();
}

const actions = {
  hero: (arg) => { state.heroId = arg; sfx.select(); render(); },
  difficulty: (arg) => { state.difficulty = arg; render(); },
  dailySeed: () => {
    const d = new Date();
    state.seedText = `daily-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    render();
  },
  start: () => {
    const input = document.getElementById('seedInput');
    const text = (input ? input.value : state.seedText).trim();
    const seed = !text ? Math.floor(Math.random() * 1e9) : /^\d+$/.test(text) ? Number(text) : hashSeed(text);
    sfx.turn();
    startRun(seed);
  },
  again: () => { state.run = null; state.screen = 'title'; render(); },
  sameSeed: () => startRun(state.run.seed),
  node: (arg) => {
    const [row, idx] = arg.split(':').map(Number);
    const node = availableNodes(state.run).find((n) => n.row === row && n.idx === idx);
    if (node) { sfx.turn(); enterNode(node); }
  },
  card: (arg) => tryPlayCard(Number(arg)),
  enemy: (arg) => {
    const i = Number(arg);
    if (state.selected != null) tryPlayCard(state.selected, i);
    else if (state.armedPotion != null) tryPotion(state.armedPotion, i);
  },
  potion: (arg) => tryPotion(Number(arg)),
  endTurn: () => {
    if (state.busy || !state.battle || state.battle.over) return;
    state.selected = null; state.armedPotion = null; state.targeting = false;
    state.busy = true;
    sfx.turn();
    const events = endTurn(state.run, state.battle);
    state.banner = state.run.over ? '' : `Turn ${state.battle.turn}`;
    render(); playEvents(events);
    setTimeout(() => {
      state.busy = false; state.banner = '';
      if (!resolveBattleIfOver()) render();
    }, 650);
  },
  rewardCard: (arg) => { claimRewards(state.run, state.rewards, arg); sfx.gold(); leaveToMap(); },
  rewardSkip: () => { claimRewards(state.run, state.rewards, null); leaveToMap(); },
  shopCard: (arg) => {
    const item = state.shop.cards[Number(arg)];
    if (item.sold || state.run.gold < item.price) return;
    state.run.gold -= item.price; item.sold = true;
    state.run.deck.push({ id: item.id, up: false, uid: Date.now() + Math.random() });
    sfx.gold(); render();
  },
  shopRelic: () => {
    const item = state.shop.relic;
    if (!item || item.sold || state.run.gold < item.price) return;
    state.run.gold -= item.price; item.sold = true;
    gainRelic(state.run, item.id); sfx.power(); render();
  },
  shopPotion: (arg) => {
    const item = state.shop.potions[Number(arg)];
    if (item.sold || state.run.gold < item.price) return;
    if (state.run.potions.length >= state.run.potionSlots) { announce('Potion belt is full.'); return; }
    state.run.gold -= item.price; item.sold = true;
    state.run.potions.push(item.id); sfx.potion(); render();
  },
  shopRemove: () => {
    if (state.shop.removed || state.run.gold < state.shop.removePrice) return;
    state.pick = { mode: 'remove', cancellable: true, after: 'shop' };
    state.screen = 'pick'; render();
  },
  restHeal: () => { heal(state.run, restHealAmount(state.run)); sfx.heal(); leaveToMap(); },
  restUpgrade: () => { state.pick = { mode: 'upgrade', cancellable: false, after: 'map' }; state.screen = 'pick'; render(); },
  eventChoice: (arg) => {
    const out = applyEventChoice(state.run, state.event, Number(arg));
    if (out.needsPick) {
      state.pick = { mode: out.needsPick, cancellable: false, after: 'map' };
      state.screen = 'pick'; render(); return;
    }
    state.eventMessage = out.message;
    if (state.run.over) { finishRun(); return; }
    render();
  },
  pickCard: (arg) => {
    const i = Number(arg);
    const inst = state.run.deck[i];
    if (!inst) return;
    if (state.pick.mode === 'upgrade') { inst.up = true; sfx.power(); }
    else {
      state.run.deck.splice(i, 1);
      if (state.pick.mode === 'removeForGold') { state.run.gold += 60; sfx.gold(); }
      if (state.pick.after === 'shop') {
        state.run.gold -= state.shop.removePrice;
        state.shop.removed = true;
      }
      sfx.card();
    }
    const after = state.pick.after;
    state.pick = null;
    if (after === 'shop') { state.screen = 'shop'; render(); }
    else leaveToMap();
  },
  pickCancel: () => {
    const after = state.pick.after;
    state.pick = null;
    state.screen = after === 'shop' ? 'shop' : 'map';
    render();
  },
  leaveNode: () => leaveToMap(),
  deck: () => { if (state.run) { state.deckOpen = !state.deckOpen; render(); } },
  closeDeck: () => { state.deckOpen = false; render(); },
  mute: () => { state.muted = !state.muted; setMuted(state.muted); render(); },
};

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) fn(el.dataset.arg);
});
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'm') return actions.mute();
  if (k === 'd' && state.run) return actions.deck();
  if (k === 'escape') {
    if (state.deckOpen) return actions.closeDeck();
    state.selected = null; state.armedPotion = null; state.targeting = false;
    return render();
  }
  if (state.screen !== 'battle' || state.deckOpen) return;
  if (k === 'e' || k === ' ') { e.preventDefault(); return actions.endTurn(); }
  const n = Number(k);
  if (n >= 1 && n <= 9) tryPlayCard(n - 1);
});

// Screenshot states (?shot=battle|map|reward|boss&seed=N) build a real,
// deterministic mid-run scene with the engine itself. See shots.js.
const params = new URLSearchParams(location.search);
if (params.has('shot')) {
  applyShot(state, params.get('shot'), Number(params.get('seed') || 7), { enterNode, render, playEvents });
} else {
  render();
}
export { state };
