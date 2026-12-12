// DOM rendering: pure string builders for every screen. main.js owns state
// and wires clicks through data-act attributes.
import { HEROES, CARDS, RELICS, POTIONS } from './data.js';
import { cardView, intentText, availableNodes, restHealAmount, hasRelic } from './engine.js';
import { glyph, NODE_GLYPH, NODE_LABEL } from './glyphs.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const heroOf = (run) => HEROES.find((h) => h.id === run.heroId);

export function cardHtml(inst, opts = {}) {
  const v = cardView(inst);
  const cls = ['card', v.type, v.rarity, inst.up ? 'upgraded' : '', opts.cls || ''].join(' ');
  const style = opts.style ? ` style="${opts.style}"` : '';
  const act = opts.act ? ` data-act="${opts.act}" data-arg="${opts.arg ?? ''}"` : '';
  return `<div class="${cls}"${style}${act} title="${esc(v.name)} — ${esc(v.desc)}">
    <div class="cost">${v.cost === 99 ? '—' : v.cost}</div>
    <div class="cname">${esc(v.name)}${inst.up ? ' +' : ''}</div>
    <div class="art">${glyph(v.glyph, 52)}</div>
    <div class="ctype">${v.type}${v.exhaust ? ' · exhaust' : ''}${v.ethereal ? ' · ethereal' : ''}</div>
    <div class="cdesc">${esc(v.desc)}</div>
    ${opts.key ? `<div class="keyHint">${opts.key}</div>` : ''}
  </div>`;
}

function statusChips(status, isPlayer = false) {
  const chips = [];
  const add = (cls, label) => chips.push(`<span class="chip ${cls}">${label}</span>`);
  if (status.str) add('str', `Strength ${status.str > 0 ? '+' : ''}${status.str}`);
  if (isPlayer && status.dex) add('str', `Dexterity +${status.dex}`);
  if (status.vuln) add('vuln', `Vulnerable ${status.vuln}`);
  if (status.weak) add('weak', `Weak ${status.weak}`);
  if (status.poison) add('poison', `Poison ${status.poison}`);
  if (isPlayer && status.frail) add('frail', `Frail ${status.frail}`);
  if (isPlayer && status.thorns) add('poison', `Thorns ${status.thorns}`);
  if (isPlayer && status.regen) add('poison', `Regen ${status.regen}`);
  return chips.join('');
}

export function topBarHtml(state) {
  const { run } = state;
  if (!run) return '';
  const hero = heroOf(run);
  const relics = run.relics.map((id) =>
    `<span class="relicChip" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].desc)}">${glyph(RELICS[id].glyph, 19)}</span>`).join('');
  const potions = run.potions.map((id, i) =>
    `<button class="potionChip ${state.armedPotion === i ? 'armed' : ''}" data-act="potion" data-arg="${i}" ${state.screen !== 'battle' ? 'disabled' : ''} title="${esc(POTIONS[id].name)} — ${esc(POTIONS[id].desc)}">${glyph(POTIONS[id].glyph, 19)}</button>`).join('');
  const emptySlots = Array.from({ length: Math.max(0, run.potionSlots - run.potions.length) },
    () => '<span class="potionChip" style="opacity:.3" title="Empty potion slot">·</span>').join('');
  return `<div id="topbar">
    <span class="brand">Cinder Cartographer</span>
    <span class="stat" title="${esc(hero.name)}">${glyph(hero.glyph, 20)} ${esc(hero.name.split(',')[0])}</span>
    <span class="stat"><span class="hpbar"><i style="width:${Math.max(0, run.hp / run.maxHp * 100)}%"></i><span>${run.hp} / ${run.maxHp} HP</span></span></span>
    <span class="stat" title="Gold">${glyph('coin', 19)} ${run.gold}</span>
    <span class="stat" title="Floor">Floor ${run.floor} / 13</span>
    <span class="stat" title="Seed">Seed ${run.seed}</span>
    <span style="display:flex;gap:5px">${potions}${emptySlots}</span>
    <span class="relicRow">${relics}</span>
    <button class="topBtn" data-act="deck">Deck (${run.deck.length})</button>
    <button class="topBtn" data-act="mute">${state.muted ? 'Unmute' : 'Mute'} (M)</button>
  </div>`;
}

export function titleHtml(state) {
  const heroes = HEROES.map((h) => `
    <button class="panel heroCard ${state.heroId === h.id ? 'chosen' : ''}" data-act="hero" data-arg="${h.id}">
      <span class="face" style="color:${h.color};border-color:${h.color}">${glyph(h.glyph, 44)}</span>
      <h3>${esc(h.name)}</h3>
      <p>${esc(h.blurb)}</p>
      <p><b>${h.hp} HP</b> · ${h.energy} energy · relic: ${esc(RELICS[h.relic].name)}</p>
      <p class="passive">${esc(h.passive)}</p>
    </button>`).join('');
  return `<div class="centerCol">
    <h1 class="title">Cinder Cartographer</h1>
    <p class="subtitle">Chart the Ashen Reaches. Build a deck. Burn the Archivist's ledger — or join it.</p>
    <div class="heroRow">${heroes}</div>
    <div class="segRow">
      <button class="seg ${state.difficulty === 'normal' ? 'on' : ''}" data-act="difficulty" data-arg="normal">Wanderer (normal)</button>
      <button class="seg ${state.difficulty === 'ember' ? 'on' : ''}" data-act="difficulty" data-arg="ember">Ember (hard: tougher foes, less gold)</button>
      <input class="seedInput" id="seedInput" placeholder="Seed (blank = random)" value="${esc(state.seedText)}">
      <button class="seg" data-act="dailySeed">Daily seed</button>
    </div>
    <button class="bigBtn" data-act="start">Begin the climb</button>
    ${state.best ? `<p class="subtitle">Best score so far: ${state.best}</p>` : ''}
    <div class="panel helpBox">
      <b>How to play.</b> Pick a road on the map — battles, elites, rests, shops and strange events —
      until the <b>Ash Archivist</b> waits at the top. In battle you draw 5 cards and spend
      <b>energy</b> to play them; enemies telegraph their <b>intent</b> above their heads, so Block
      before the big hit lands. <b>Vulnerable</b> takes +50% damage, <b>Weak</b> deals −25%,
      <b>Poison</b> ticks every turn. Win cards, relics and potions; upgrade or remove cards to
      sharpen the deck. Click a card, then a target. Keys <b>1–9</b> play cards, <b>E</b> ends the
      turn, <b>D</b> views the deck, <b>Esc</b> cancels.
    </div>
  </div>`;
}

export function mapHtml(state) {
  const { run } = state;
  const avail = new Set(availableNodes(run).map((n) => `${n.row}:${n.idx}`));
  const visited = new Set(run.visited.map((v) => `${v.row}:${v.idx}`));
  const pos = (n) => ({ x: 50 + (n.x - 0.5) * 58, y: 95 - n.row * (89 / 12) });
  let edges = '';
  for (const row of run.map) for (const n of row) for (const j of n.next) {
    const a = pos(n), b = pos(run.map[n.row + 1][j]);
    const hot = visited.has(`${n.row}:${n.idx}`) && (visited.has(`${n.row + 1}:${j}`) || avail.has(`${n.row + 1}:${j}`));
    edges += `<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" stroke="${hot ? '#e8763d' : '#54402a'}" stroke-width="${hot ? 3 : 2}" stroke-dasharray="${hot ? '' : '5 6'}" opacity="${hot ? 0.95 : 0.6}"/>`;
  }
  let nodes = '';
  for (const row of run.map) for (const n of row) {
    const p = pos(n);
    const key = `${n.row}:${n.idx}`;
    const isAvail = avail.has(key);
    const isCurrent = run.pos && run.pos.row === n.row && run.pos.idx === n.idx;
    const cls = ['mapNode', n.type === 'boss' ? 'bossNode' : '', visited.has(key) ? 'visited' : '', isCurrent ? 'current' : '', isAvail ? 'avail' : ''].join(' ');
    nodes += `<button class="${cls}" style="left:${p.x}%;top:${p.y}%" ${isAvail ? `data-act="node" data-arg="${n.row}:${n.idx}"` : 'disabled'} title="${NODE_LABEL[n.type]} — floor ${n.row + 1}">
      ${glyph(NODE_GLYPH[n.type], n.type === 'boss' ? 40 : 28)}<small>${NODE_LABEL[n.type]}</small></button>`;
  }
  return `<div id="mapWrap">
    <h2>The Ashen Reaches</h2>
    <p class="hint">${run.pos ? 'Choose your next road.' : 'Every road ends at the Archivist. Choose where to begin.'} Elites guard relics; rests mend or sharpen.</p>
    <div id="mapBoard"><svg class="edges" preserveAspectRatio="none">${edges}</svg>${nodes}</div>
  </div>`;
}

export function battleHtml(state) {
  const { run, battle } = state;
  const hero = heroOf(run);
  const enemies = battle.enemies.map((e, i) => {
    const m = e.intent;
    const intentCls = !m ? '' : m.kind === 'buff' ? 'buff' : m.kind === 'defend' ? 'defend' : m.kind === 'debuff' ? 'debuff' : '';
    const intentIcon = !m ? '' : m.kind === 'defend' ? '🛡' : m.kind === 'buff' ? '▲' : m.kind === 'debuff' ? '▼' : '⚔';
    return `<div class="enemy ${e.boss ? 'boss' : ''} ${e.elite ? 'elite' : ''} ${e.dead ? 'dead' : ''} ${state.targeting ? 'targetable' : ''}" data-act="enemy" data-arg="${i}" id="enemy-${i}">
      <div><span class="intent ${intentCls}" title="Intent: what this enemy will do after your turn">${e.dead ? '—' : `${intentIcon} ${esc(intentText(e))}`}</span></div>
      <div class="figure" style="color:${e.color};border-color:${e.color}">${glyph(e.glyph, e.boss ? 104 : 84)}</div>
      <div class="ename">${esc(e.name)}${e.elite ? ' ★' : ''}${e.boss && e.phase === 2 ? ' — ENRAGED' : ''}</div>
      <div class="ehp"><i style="width:${Math.max(0, e.hp / e.maxHp * 100)}%"></i><span>${e.hp} / ${e.maxHp}${e.block ? ` · 🛡${e.block}` : ''}</span></div>
      <div class="chips">${e.block ? `<span class="chip block">Block ${e.block}</span>` : ''}${statusChips(e.status)}</div>
    </div>`;
  }).join('');
  const n = battle.hand.length;
  const hand = battle.hand.map((inst, i) => {
    const v = cardView(inst);
    const playable = !v.unplayable && (v.cost === 'X' ? battle.energy > 0 : battle.energy >= v.cost);
    const rot = n > 1 ? (i - (n - 1) / 2) * 4.2 : 0;
    const lift = Math.abs(i - (n - 1) / 2) * 5;
    return cardHtml(inst, {
      act: 'card', arg: i, key: i < 9 ? String(i + 1) : '',
      cls: `${playable ? '' : 'unplayable'} ${state.selected === i ? 'selected' : ''}`,
      style: `--rot:${rot}deg;--lift:${lift}px;z-index:${i + 1}`,
    });
  }).join('');
  const powers = Object.entries(battle.powers).map(([id, stacks]) =>
    `<span class="chip str">${esc({ emberHeart: 'Ember Heart', stoneSkin: 'Stoneskin', echo: 'Echo Chamber', livingAtlas: 'Living Atlas' }[id] || id)}${stacks > 1 ? ' ×' + stacks : ''}</span>`).join('');
  return `<div id="battle" class="${state.shake ? 'shake' : ''}">
    <svg id="scenery" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="800" cy="215" r="150" fill="#f2d8a022"/><circle cx="800" cy="215" r="104" fill="#f2d8a02e"/>
      <path d="M0 700 L0 560 L240 470 L430 545 L640 455 L860 540 L1080 460 L1300 545 L1600 480 L1600 700 Z" fill="#17100bcc"/>
      <path d="M120 700 V430 M120 430 a70 70 0 0 1 140 0 V700 M260 700 V500" stroke="#2c1f13" stroke-width="34" fill="none"/>
      <path d="M1340 700 V410 M1340 410 a80 80 0 0 1 160 0 V700" stroke="#241a10" stroke-width="38" fill="none"/>
      <path d="M0 700 L0 625 L360 575 L760 620 L1180 570 L1600 620 L1600 700 Z" fill="#100b07e6"/>
    </svg>
    <div id="battleLog">${esc(state.log)}</div>
    <div id="turnBanner" class="${state.banner ? 'show' : ''}">${esc(state.banner || '')}</div>
    <div id="arena">${enemies}</div>
    <div id="playerPanel">
      <div class="figure" style="color:${hero.color};border-color:${hero.color}">${glyph(hero.glyph, 62)}</div>
      <div class="pname">${esc(hero.name.split(',')[0])}</div>
      <div class="chips">${battle.playerBlock ? `<span class="chip block">Block ${battle.playerBlock}</span>` : ''}${statusChips(battle.pStatus, true)}${powers}</div>
    </div>
    <div id="energyOrb" title="Energy: spend it to play cards">${battle.energy}<small>ENERGY</small></div>
    <div class="pile" id="drawPile"><div class="stack">${battle.drawPile.length}</div>Draw pile</div>
    <div class="pile" id="discardPile"><div class="stack">${battle.discard.length}</div>Discard · ${battle.exhaustPile.length} exhausted</div>
    <button class="bigBtn" id="endTurnBtn" data-act="endTurn" ${state.busy ? 'disabled' : ''}>End Turn (E)</button>
    <div id="hand">${hand || '<p class="screenSub">No cards in hand — end your turn.</p>'}</div>
  </div>`;
}

export function rewardHtml(state) {
  const r = state.rewards;
  const loot = [`<span class="lootChip">${glyph('coin', 20)} +${r.gold} gold</span>`];
  if (r.relic) loot.push(`<span class="lootChip" title="${esc(RELICS[r.relic].desc)}">${glyph(RELICS[r.relic].glyph, 20)} Relic: ${esc(RELICS[r.relic].name)}</span>`);
  if (r.potion) loot.push(`<span class="lootChip" title="${esc(POTIONS[r.potion].desc)}">${glyph(POTIONS[r.potion].glyph, 20)} Potion: ${esc(POTIONS[r.potion].name)}${state.run.potions.length >= state.run.potionSlots ? ' (belt full!)' : ''}</span>`);
  const cards = r.cards.map((id) => cardHtml({ id, up: false }, { act: 'rewardCard', arg: id })).join('');
  return `<div class="centerCol">
    <h2 class="screenTitle">Victory — the road clears</h2>
    <div class="rewardLoot">${loot.join('')}</div>
    <p class="screenSub">Choose a card for your deck, or skip to keep it lean.</p>
    <div class="cardGrid">${cards}</div>
    <button class="ghostBtn" data-act="rewardSkip">Skip card</button>
  </div>`;
}

export function shopHtml(state) {
  const { run, shop } = state;
  const cards = shop.cards.map((item, i) => `<div class="shopItem">
      <div class="${item.sold ? 'soldOut' : ''}">${cardHtml({ id: item.id, up: false }, { act: 'shopCard', arg: i, cls: run.gold < item.price ? 'dim' : '' })}</div>
      <div class="priceTag ${run.gold < item.price ? 'cant' : ''}">${item.sold ? 'Sold' : `🪙 ${item.price}`}</div></div>`).join('');
  const relic = shop.relic ? `<div class="shopItem">
      <button class="panel choiceBtn ${shop.relic.sold ? 'soldOut' : ''}" data-act="shopRelic" ${shop.relic.sold || run.gold < shop.relic.price ? 'disabled' : ''} style="width:210px;text-align:center">
      <span style="color:var(--gold)">${glyph(RELICS[shop.relic.id].glyph, 44)}</span><br><b>${esc(RELICS[shop.relic.id].name)}</b>
      <small>${esc(RELICS[shop.relic.id].desc)}</small></button>
      <div class="priceTag ${run.gold < shop.relic.price ? 'cant' : ''}">${shop.relic.sold ? 'Sold' : `🪙 ${shop.relic.price}`}</div></div>` : '';
  const potions = shop.potions.map((item, i) => `<div class="shopItem">
      <button class="panel choiceBtn ${item.sold ? 'soldOut' : ''}" data-act="shopPotion" data-arg="${i}" ${item.sold || run.gold < item.price ? 'disabled' : ''} style="width:180px;text-align:center">
      <span style="color:#9fd8d2">${glyph(POTIONS[item.id].glyph, 38)}</span><br><b>${esc(POTIONS[item.id].name)}</b>
      <small>${esc(POTIONS[item.id].desc)}</small></button>
      <div class="priceTag ${run.gold < item.price ? 'cant' : ''}">${item.sold ? 'Sold' : `🪙 ${item.price}`}</div></div>`).join('');
  return `<div class="centerCol">
    <h2 class="screenTitle">The Toll-Keeper's Stall</h2>
    <p class="screenSub">"Maps, tonics, and one careful erasure. Gold only — the ash takes the rest." You have 🪙 ${run.gold}.</p>
    <div class="shopShelf">${cards}</div>
    <div class="shopShelf">${relic}${potions}
      <div class="shopItem"><button class="panel choiceBtn" data-act="shopRemove" ${shop.removed || run.gold < shop.removePrice ? 'disabled' : ''} style="width:190px;text-align:center">
        <span style="color:var(--rose)">${glyph('quill', 38)}</span><br><b>Erase a card</b>
        <small>Remove one card from your deck, permanently.</small></button>
        <div class="priceTag ${run.gold < shop.removePrice ? 'cant' : ''}">${shop.removed ? 'Used' : `🪙 ${shop.removePrice}`}</div></div>
    </div>
    <button class="bigBtn" data-act="leaveNode">Leave the stall</button>
  </div>`;
}

export function restHtml(state) {
  const { run } = state;
  const healAmt = Math.min(restHealAmount(run), run.maxHp - run.hp);
  const canUpgrade = run.deck.some((c) => !c.up && CARDS[c.id].rarity !== 'status');
  return `<div class="centerCol">
    <span class="eventGlyph">${glyph('rest', 72)}</span>
    <h2 class="screenTitle">A Quiet Overhang</h2>
    <p class="eventText">Embers settle. For once, nothing is hunting you. Mend your wounds, or sharpen a page of your atlas by firelight.</p>
    <div class="choiceCol">
      <button class="choiceBtn" data-act="restHeal" ${healAmt <= 0 ? 'disabled' : ''}>Rest — heal ${healAmt} HP<small>Recover 30% of max HP${hasRelic(run, 'secondBreakfast') ? ' (+15 from Second Breakfast)' : ''}.</small></button>
      <button class="choiceBtn" data-act="restUpgrade" ${canUpgrade ? '' : 'disabled'}>Smith — upgrade a card<small>Choose a card; it improves for the rest of the run.</small></button>
    </div>
  </div>`;
}

export function eventHtml(state) {
  const ev = state.event;
  const choices = ev.choices.map((c, i) => {
    const cant = c.needsGold && state.run.gold < c.needsGold;
    return `<button class="choiceBtn" data-act="eventChoice" data-arg="${i}" ${cant ? 'disabled' : ''}>${esc(c.label)}${cant ? ` (need ${c.needsGold} gold)` : ''}<small>${esc(c.detail)}</small></button>`;
  }).join('');
  return `<div class="centerCol">
    <span class="eventGlyph">${glyph(ev.glyph, 72)}</span>
    <h2 class="screenTitle">${esc(ev.name)}</h2>
    <p class="eventText">${esc(state.eventMessage || ev.text)}</p>
    ${state.eventMessage
      ? '<button class="bigBtn" data-act="leaveNode">Continue</button>'
      : `<div class="choiceCol">${choices}</div>`}
  </div>`;
}

export function treasureHtml(state) {
  const t = state.treasure;
  return `<div class="centerCol">
    <span class="eventGlyph" style="color:var(--gold)">${glyph('chest', 88)}</span>
    <h2 class="screenTitle">A Cartographer's Cache</h2>
    <p class="eventText">Someone buried their route-money here and never came back for it.</p>
    <div class="rewardLoot">
      <span class="lootChip">${glyph('coin', 20)} +${t.gold} gold</span>
      ${t.relic ? `<span class="lootChip" title="${esc(RELICS[t.relic].desc)}">${glyph(RELICS[t.relic].glyph, 20)} ${esc(RELICS[t.relic].name)} — ${esc(RELICS[t.relic].desc)}</span>` : ''}
    </div>
    <button class="bigBtn" data-act="leaveNode">Take it and go</button>
  </div>`;
}

export function pickCardHtml(state) {
  const { run, pick } = state;
  const cards = run.deck.map((inst, i) => {
    const v = cardView(inst);
    const ok = pick.mode === 'upgrade' ? (!inst.up && v.rarity !== 'status') : true;
    return cardHtml(inst, { act: ok ? 'pickCard' : '', arg: i, cls: ok ? '' : 'dim' });
  }).join('');
  const titles = { upgrade: 'Choose a card to upgrade', remove: 'Choose a card to remove', removeForGold: 'Choose a card to melt down (+60 gold)' };
  return `<div class="centerCol">
    <h2 class="screenTitle">${titles[pick.mode]}</h2>
    <p class="screenSub">Your deck has ${run.deck.length} cards. A lean deck draws its best pages more often.</p>
    <div class="cardGrid">${cards}</div>
    ${pick.cancellable ? '<button class="ghostBtn" data-act="pickCancel">Cancel</button>' : ''}
  </div>`;
}

export function endHtml(state) {
  const { run } = state;
  const s = run.stats;
  const box = (v, label) => `<div class="panel statBox"><b>${v}</b><span>${label}</span></div>`;
  return `<div class="centerCol">
    <span class="eventGlyph" style="color:${run.won ? 'var(--gold)' : 'var(--rose)'}">${glyph(run.won ? 'boss' : 'skull', 84)}</span>
    <h2 class="screenTitle">${run.won ? 'The Ledger Burns — You Win!' : 'The Ash Claims Another Map'}</h2>
    <p class="eventText">${run.won
      ? 'The Ash Archivist crumbles into loose pages. Somewhere below, roads you charted are already being walked by strangers. The Reaches have a map at last — yours.'
      : `You fell on floor ${run.floor} of 13. The ash keeps your unfinished atlas; the next cartographer will find your notes in the margins.`}</p>
    <div class="statsGrid">
      ${box(state.score, 'Score')}${box(run.floor + ' / 13', 'Floor reached')}${box(s.battles, 'Battles fought')}
      ${box(s.elites, 'Elites slain')}${box(s.cardsPlayed, 'Cards played')}${box(s.damageDealt, 'Damage dealt')}
      ${box(run.deck.length, 'Deck size')}${box(run.relics.length, 'Relics')}${box(run.gold, 'Gold left')}
    </div>
    <p class="screenSub">Seed ${run.seed} · ${esc(heroOf(run).name)} · ${run.difficulty === 'ember' ? 'Ember' : 'Wanderer'}${state.best ? ` · Best score ${state.best}` : ''}</p>
    <div class="segRow">
      <button class="bigBtn" data-act="again">New climb</button>
      <button class="ghostBtn" data-act="sameSeed">Retry this seed</button>
    </div>
  </div>`;
}

export function deckOverlayHtml(state) {
  const sorted = [...state.run.deck].sort((a, b) =>
    CARDS[a.id].rarity.localeCompare(CARDS[b.id].rarity) || CARDS[a.id].name.localeCompare(CARDS[b.id].name));
  return `<div class="overlay">
    <h2>Your Deck (${sorted.length} cards)</h2>
    <p class="screenSub">Relics: ${state.run.relics.map((id) => esc(RELICS[id].name)).join(' · ') || 'none'}</p>
    <div class="cardGrid" style="margin-top:16px">${sorted.map((inst) => cardHtml(inst)).join('')}</div>
    <div class="closeRow"><button class="bigBtn" data-act="closeDeck">Close (D)</button></div>
  </div>`;
}
