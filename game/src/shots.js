// Deterministic screenshot scenes (?shot=battle|map|reward|boss&seed=N).
// Each builds a genuine mid-run state with the engine — the same code a
// player runs — then renders it, so screenshots are real gameplay frames.
import { newRun, startBattle, startPlayerTurn, makeCard, gainRelic, availableNodes, makeEnemy, chooseIntent } from './engine.js';

function seasonedRun(seed) {
  const run = newRun(seed, 'cartographer', 'normal');
  run.deck.push(
    makeCard('pinDown', true), makeCard('cinderSweep'), makeCard('adrenalineInk'),
    makeCard('flurryOfPages'), makeCard('ironAtlas'), makeCard('emberHeart'),
    makeCard('venomLedger'), makeCard('cartographersEdge'),
  );
  gainRelic(run, 'emberLocket');
  gainRelic(run, 'surveyorsKit');
  gainRelic(run, 'venomRing');
  run.potions.push('fireFlask', 'energyDraught');
  run.gold = 187;
  return run;
}
function walkTo(run, targetRow) {
  // Follow first-available roads so visited/current markers are real.
  while ((!run.pos && targetRow >= 0) || (run.pos && run.pos.row < targetRow)) {
    const node = availableNodes(run)[0];
    run.pos = { row: node.row, idx: node.idx };
    run.floor = node.row + 1;
    run.visited.push({ row: node.row, idx: node.idx });
  }
}

export function applyShot(state, name, seed, helpers) {
  const run = seasonedRun(seed);
  state.run = run;
  if (name === 'map') {
    walkTo(run, 5);
    run.hp = 52;
    state.screen = 'map';
  } else if (name === 'reward') {
    walkTo(run, 3);
    run.hp = 58;
    state.rewards = {
      gold: 41, cards: ['wildfire', 'echoChamber', 'grandSurvey'],
      relic: 'ironBookmark', potion: 'swiftElixir',
    };
    state.screen = 'reward';
  } else if (name === 'boss') {
    walkTo(run, 11);
    run.hp = 47;
    run.deck.push(makeCard('finalDraft', true), makeCard('phoenixDraft'), makeCard('masterstroke'));
    gainRelic(run, 'warDrum');
    gainRelic(run, 'phoenixFeather');
    const node = availableNodes(run)[0]; // the boss node
    run.pos = { row: node.row, idx: node.idx };
    run.floor = 13;
    run.visited.push({ row: node.row, idx: node.idx });
    const battle = startBattle(run, 'boss');
    state.battle = battle;
    startPlayerTurn(run, battle);
    const boss = battle.enemies[0];
    boss.hp = Math.round(boss.maxHp * 0.62);
    boss.status.poison = 9;
    boss.status.vuln = 2;
    battle.playerBlock = 13;
    battle.pStatus.str = 2;
    battle.hand = [
      makeCard('finalDraft', true), makeCard('pinDown', true), makeCard('ironAtlas'),
      makeCard('adrenalineInk'), makeCard('venomLedger'), makeCard('survey'),
    ];
    battle.energy = 3;
    state.log = 'The Ash Archivist opens the ledger to your name. Block the 19, or end it now.';
    state.screen = 'battle';
  } else { // battle (cover)
    walkTo(run, 4);
    run.hp = 61;
    const battle = startBattle(run, 'battle');
    if (battle.enemies.length === 1) { // a two-foe cover reads better
      const second = makeEnemy(run, 'thornDryad');
      chooseIntent(run, second);
      battle.enemies.push(second);
    }
    state.battle = battle;
    startPlayerTurn(run, battle);
    battle.enemies.forEach((e, i) => {
      e.status.poison = i === 0 ? 6 : 0;
      e.status.vuln = i === 0 ? 2 : 0;
      if (i === 0) e.hp = Math.max(9, Math.round(e.hp * 0.55));
    });
    battle.playerBlock = 9;
    battle.pStatus.str = 1;
    battle.hand = [
      makeCard('flurryOfPages'), makeCard('pinDown', true), makeCard('cinderSweep'),
      makeCard('ashGuard'), makeCard('emberToss', true), makeCard('adrenalineInk'),
    ];
    battle.energy = 3;
    state.log = 'Vulnerable + Poison are ticking. Flurry of Pages will finish the first foe.';
    state.screen = 'battle';
  }
  helpers.render();
}
