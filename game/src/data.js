// All content definitions for Cinder Cartographer: heroes, cards, relics,
// potions, enemies and events. Pure data — the engine interprets card "ops".
//
// Card op vocabulary (interpreted in engine.js):
//   dmg n | dmgAll n | hits n x | block n | draw n | energy n | heal n
//   vuln n | weak n | poison n | poisonAll n | str n | dex n | thorns n
//   regen n | selfDmg n | gold n | maxHp n | cleanse | discardDraw
//   blockDmg (damage = your Block) | venomDmg (damage = target Poison x2)
//   addCard id (into hand) | upgradeHand | power id n | exhaustHand n
//   ifPoisoned n (bonus damage if target is Poisoned) | drawIfKill n

export const HEROES = [
  {
    id: 'cartographer', name: 'Maren, the Cartographer', glyph: 'compass',
    color: '#e8a33d', hp: 74, energy: 3,
    blurb: 'Charts the Ashen Reaches in ink and ember. Balanced strikes, sturdy Block, and a compass that always points at trouble.',
    passive: 'Surveyor: start each battle with 4 Block.',
    relic: 'brassCompass',
    deck: ['inkSlash', 'inkSlash', 'inkSlash', 'inkSlash', 'wardSketch', 'wardSketch', 'wardSketch', 'wardSketch', 'survey', 'emberToss'],
  },
  {
    id: 'pyre', name: 'Sable, the Pyre Witch', glyph: 'flame',
    color: '#c94f6d', hp: 66, energy: 3,
    blurb: 'Burned her own village\'s ledger and never looked back. Poison, Weak and slow, certain ruin.',
    passive: 'Kindling: the first enemy each battle starts with 3 Poison.',
    relic: 'ashenVial',
    deck: ['inkSlash', 'inkSlash', 'inkSlash', 'wardSketch', 'wardSketch', 'wardSketch', 'venomDart', 'venomDart', 'smokeVeil', 'survey'],
  },
];

// rarity: starter | common | uncommon | rare | curse-ish (status)
export const CARDS = {
  inkSlash:    { name: 'Ink Slash', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', glyph: 'slash', desc: 'Deal 6 damage.', ops: [['dmg', 6]], up: { desc: 'Deal 9 damage.', ops: [['dmg', 9]] } },
  wardSketch:  { name: 'Ward Sketch', cost: 1, type: 'skill', rarity: 'starter', target: 'self', glyph: 'shield', desc: 'Gain 5 Block.', ops: [['block', 5]], up: { desc: 'Gain 8 Block.', ops: [['block', 8]] } },
  survey:      { name: 'Survey the Field', cost: 1, type: 'skill', rarity: 'starter', target: 'self', glyph: 'eye', desc: 'Draw 2 cards. Exhaust.', ops: [['draw', 2]], exhaust: true, up: { desc: 'Draw 3 cards. Exhaust.', ops: [['draw', 3]] } },
  emberToss:   { name: 'Ember Toss', cost: 0, type: 'attack', rarity: 'starter', target: 'enemy', glyph: 'flame', desc: 'Deal 4 damage.', ops: [['dmg', 4]], up: { desc: 'Deal 6 damage.', ops: [['dmg', 6]] } },
  venomDart:   { name: 'Venom Dart', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', glyph: 'dart', desc: 'Deal 3 damage. Apply 3 Poison.', ops: [['dmg', 3], ['poison', 3]], up: { desc: 'Deal 4 damage. Apply 5 Poison.', ops: [['dmg', 4], ['poison', 5]] } },
  smokeVeil:   { name: 'Smoke Veil', cost: 1, type: 'skill', rarity: 'starter', target: 'self', glyph: 'smoke', desc: 'Gain 4 Block. Apply 1 Weak to ALL enemies.', ops: [['block', 4], ['weakAll', 1]], up: { desc: 'Gain 6 Block. Apply 2 Weak to ALL enemies.', ops: [['block', 6], ['weakAll', 2]] } },

  // ---- common ----
  heavyStroke: { name: 'Heavy Stroke', cost: 2, type: 'attack', rarity: 'common', target: 'enemy', glyph: 'axe', desc: 'Deal 14 damage.', ops: [['dmg', 14]], up: { desc: 'Deal 19 damage.', ops: [['dmg', 19]] } },
  twinCuts:    { name: 'Twin Cuts', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', glyph: 'twin', desc: 'Deal 4 damage twice.', ops: [['hits', 4, 2]], up: { desc: 'Deal 6 damage twice.', ops: [['hits', 6, 2]] } },
  pinDown:     { name: 'Pin Down', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', glyph: 'pin', desc: 'Deal 5 damage. Apply 2 Vulnerable.', ops: [['dmg', 5], ['vuln', 2]], up: { desc: 'Deal 7 damage. Apply 3 Vulnerable.', ops: [['dmg', 7], ['vuln', 3]] } },
  cinderSweep: { name: 'Cinder Sweep', cost: 1, type: 'attack', rarity: 'common', target: 'all', glyph: 'sweep', desc: 'Deal 5 damage to ALL enemies.', ops: [['dmgAll', 5]], up: { desc: 'Deal 8 damage to ALL enemies.', ops: [['dmgAll', 8]] } },
  ashGuard:    { name: 'Ash Guard', cost: 1, type: 'skill', rarity: 'common', target: 'self', glyph: 'shield', desc: 'Gain 8 Block.', ops: [['block', 8]], up: { desc: 'Gain 11 Block.', ops: [['block', 11]] } },
  sidestep:    { name: 'Sidestep', cost: 1, type: 'skill', rarity: 'common', target: 'self', glyph: 'step', desc: 'Gain 5 Block. Draw 1 card.', ops: [['block', 5], ['draw', 1]], up: { desc: 'Gain 7 Block. Draw 1 card.', ops: [['block', 7], ['draw', 1]] } },
  quickNotes:  { name: 'Quick Notes', cost: 0, type: 'skill', rarity: 'common', target: 'self', glyph: 'note', desc: 'Draw 1 card.', ops: [['draw', 1]], up: { desc: 'Draw 2 cards. Exhaust.', ops: [['draw', 2]], exhaust: true } },
  numbingMist: { name: 'Numbing Mist', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', glyph: 'smoke', desc: 'Apply 2 Weak and 2 Vulnerable.', ops: [['weak', 2], ['vuln', 2]], up: { desc: 'Apply 3 Weak and 3 Vulnerable.', ops: [['weak', 3], ['vuln', 3]] } },
  toxinCoat:   { name: 'Toxin Coat', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', glyph: 'vial', desc: 'Apply 5 Poison.', ops: [['poison', 5]], up: { desc: 'Apply 8 Poison.', ops: [['poison', 8]] } },
  shoulderCheck:{ name: 'Shoulder Check', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', glyph: 'ram', desc: 'Deal 7 damage. Gain 4 Block.', ops: [['dmg', 7], ['block', 4]], up: { desc: 'Deal 10 damage. Gain 6 Block.', ops: [['dmg', 10], ['block', 6]] } },
  kindle:      { name: 'Kindle', cost: 0, type: 'skill', rarity: 'common', target: 'self', glyph: 'flame', desc: 'Gain 1 Energy. Exhaust.', ops: [['energy', 1]], exhaust: true, up: { desc: 'Gain 2 Energy. Exhaust.', ops: [['energy', 2]] } },
  briarSkin:   { name: 'Briar Skin', cost: 1, type: 'skill', rarity: 'common', target: 'self', glyph: 'briar', desc: 'Gain 3 Thorns.', ops: [['thorns', 3]], up: { desc: 'Gain 5 Thorns.', ops: [['thorns', 5]] } },

  // ---- uncommon ----
  cartographersEdge: { name: "Cartographer's Edge", cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', glyph: 'compass', desc: 'Deal damage equal to your Block.', ops: [['blockDmg']], up: { cost: 1, desc: 'Deal damage equal to your Block.' } },
  venomLedger: { name: 'Venom Ledger', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', glyph: 'book', desc: 'Deal damage equal to twice the target\'s Poison.', ops: [['venomDmg']], up: { desc: 'Deal damage equal to 3× the target\'s Poison.', ops: [['venomDmg', 3]] } },
  flurryOfPages:{ name: 'Flurry of Pages', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', glyph: 'pages', desc: 'Deal 3 damage 4 times.', ops: [['hits', 3, 4]], up: { desc: 'Deal 4 damage 4 times.', ops: [['hits', 4, 4]] } },
  ironAtlas:   { name: 'Iron Atlas', cost: 2, type: 'skill', rarity: 'uncommon', target: 'self', glyph: 'book', desc: 'Gain 14 Block.', ops: [['block', 14]], up: { desc: 'Gain 19 Block.', ops: [['block', 19]] } },
  fieldDressing:{ name: 'Field Dressing', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', glyph: 'cross', desc: 'Heal 6 HP. Exhaust.', ops: [['heal', 6]], exhaust: true, up: { desc: 'Heal 10 HP. Exhaust.', ops: [['heal', 10]] } },
  adrenalineInk:{ name: 'Adrenaline Ink', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', glyph: 'bolt', desc: 'Gain 1 Energy. Draw 2 cards. Exhaust.', ops: [['energy', 1], ['draw', 2]], exhaust: true, up: { desc: 'Gain 2 Energy. Draw 2 cards. Exhaust.', ops: [['energy', 2], ['draw', 2]] } },
  bloodPrice:  { name: 'Blood Price', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', glyph: 'drop', desc: 'Lose 3 HP. Gain 2 Energy. Draw 1 card.', ops: [['selfDmg', 3], ['energy', 2], ['draw', 1]], up: { desc: 'Lose 3 HP. Gain 2 Energy. Draw 2 cards.', ops: [['selfDmg', 3], ['energy', 2], ['draw', 2]] } },
  whetstone:   { name: 'Whetstone Ritual', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', glyph: 'stone', desc: 'Gain 2 Strength.', ops: [['str', 2]], up: { desc: 'Gain 3 Strength.', ops: [['str', 3]] } },
  lightFeet:   { name: 'Light Feet', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', glyph: 'step', desc: 'Gain 2 Dexterity.', ops: [['dex', 2]], up: { desc: 'Gain 3 Dexterity.', ops: [['dex', 3]] } },
  plagueWind:  { name: 'Plague Wind', cost: 2, type: 'skill', rarity: 'uncommon', target: 'all', glyph: 'wind', desc: 'Apply 4 Poison and 1 Weak to ALL enemies.', ops: [['poisonAll', 4], ['weakAll', 1]], up: { desc: 'Apply 6 Poison and 2 Weak to ALL enemies.', ops: [['poisonAll', 6], ['weakAll', 2]] } },
  riposte:     { name: 'Riposte', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', glyph: 'twin', desc: 'Deal 6 damage. If the target is Poisoned, deal 6 more.', ops: [['dmg', 6], ['ifPoisoned', 6]], up: { desc: 'Deal 8 damage. If the target is Poisoned, deal 8 more.', ops: [['dmg', 8], ['ifPoisoned', 8]] } },
  redraw:      { name: 'Redraw the Map', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', glyph: 'map', desc: 'Discard your hand. Draw that many cards +1.', ops: [['discardDraw']], up: { cost: 0, desc: 'Discard your hand. Draw that many cards +1.' } },
  emberHeart:  { name: 'Ember Heart', cost: 2, type: 'power', rarity: 'uncommon', target: 'self', glyph: 'heart', desc: 'At the start of your turn, gain 1 Strength.', ops: [['power', 'emberHeart', 1]], up: { cost: 1, desc: 'At the start of your turn, gain 1 Strength.' } },
  stoneSkin:   { name: 'Stoneskin Psalm', cost: 2, type: 'power', rarity: 'uncommon', target: 'self', glyph: 'stone', desc: 'Your Block no longer expires at end of turn.', ops: [['power', 'stoneSkin', 1]], up: { cost: 1, desc: 'Your Block no longer expires at end of turn.' } },
  secondWind:  { name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', glyph: 'wind', desc: 'Exhaust all other cards in hand. Gain 4 Block per card.', ops: [['secondWind', 4]], up: { desc: 'Exhaust all other cards in hand. Gain 6 Block per card.', ops: [['secondWind', 6]] } },
  lootersEye:  { name: "Looter's Eye", cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', glyph: 'eye', desc: 'Deal 8 damage. Gain 12 gold.', ops: [['dmg', 8], ['gold', 12]], up: { desc: 'Deal 11 damage. Gain 18 gold.', ops: [['dmg', 11], ['gold', 18]] } },

  // ---- rare ----
  finalDraft:  { name: 'Final Draft', cost: 3, type: 'attack', rarity: 'rare', target: 'enemy', glyph: 'quill', desc: 'Deal 26 damage.', ops: [['dmg', 26]], up: { desc: 'Deal 34 damage.', ops: [['dmg', 34]] } },
  wildfire:    { name: 'Wildfire', cost: 'X', type: 'attack', rarity: 'rare', target: 'all', glyph: 'flame', desc: 'Deal 5 damage to ALL enemies X times.', ops: [['wildfire', 5]], up: { desc: 'Deal 7 damage to ALL enemies X times.', ops: [['wildfire', 7]] } },
  grandSurvey: { name: 'Grand Survey', cost: 2, type: 'skill', rarity: 'rare', target: 'self', glyph: 'map', desc: 'Draw 4 cards. Gain 1 Energy.', ops: [['draw', 4], ['energy', 1]], up: { cost: 1, desc: 'Draw 4 cards. Gain 1 Energy.' } },
  phoenixDraft:{ name: 'Phoenix Draft', cost: 2, type: 'skill', rarity: 'rare', target: 'self', glyph: 'phoenix', desc: 'Heal 12 HP. Gain 10 Block. Exhaust.', ops: [['heal', 12], ['block', 10]], exhaust: true, up: { desc: 'Heal 16 HP. Gain 14 Block. Exhaust.', ops: [['heal', 16], ['block', 14]] } },
  masterstroke:{ name: 'Masterstroke', cost: 2, type: 'skill', rarity: 'rare', target: 'self', glyph: 'quill', desc: 'Upgrade every card in your hand for this battle. Draw 2.', ops: [['upgradeHand'], ['draw', 2]], up: { cost: 1, desc: 'Upgrade every card in your hand for this battle. Draw 2.' } },
  venomApotheosis:{ name: 'Venom Apotheosis', cost: 2, type: 'skill', rarity: 'rare', target: 'all', glyph: 'vial', desc: 'Double every enemy\'s Poison. Apply 3 Poison to ALL.', ops: [['doublePoison'], ['poisonAll', 3]], up: { cost: 1, desc: 'Double every enemy\'s Poison. Apply 3 Poison to ALL.' } },
  echoChamber: { name: 'Echo Chamber', cost: 2, type: 'power', rarity: 'rare', target: 'self', glyph: 'echo', desc: 'The first Attack you play each turn is played twice.', ops: [['power', 'echo', 1]], up: { cost: 1, desc: 'The first Attack you play each turn is played twice.' } },
  livingAtlas: { name: 'Living Atlas', cost: 3, type: 'power', rarity: 'rare', target: 'self', glyph: 'book', desc: 'At the start of your turn, draw 1 extra card and gain 4 Block.', ops: [['power', 'livingAtlas', 1]], up: { cost: 2, desc: 'At the start of your turn, draw 1 extra card and gain 4 Block.' } },
  coupDeGrace: { name: 'Coup de Grâce', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy', glyph: 'slash', desc: 'Deal 12 damage. If this kills, gain 2 Energy and draw 2.', ops: [['dmg', 12], ['drawIfKill', 2]], up: { desc: 'Deal 16 damage. If this kills, gain 2 Energy and draw 2.', ops: [['dmg', 16], ['drawIfKill', 2]] } },

  // ---- status / curse (added by enemies & events) ----
  ashChoked:   { name: 'Ash-Choked', cost: 1, type: 'status', rarity: 'status', target: 'self', glyph: 'smoke', desc: 'Unplayable. Ethereal.', ops: [], unplayable: true, ethereal: true, up: {} },
  tornPage:    { name: 'Torn Page', cost: 0, type: 'status', rarity: 'status', target: 'self', glyph: 'pages', desc: 'Exhaust. (A page that says nothing.)', ops: [], exhaust: true, up: {} },
  dread:       { name: 'Dread', cost: 99, type: 'status', rarity: 'status', target: 'self', glyph: 'eye', desc: 'Unplayable. While in hand, you draw 1 fewer card next turn.', ops: [], unplayable: true, up: {} },
};

export const CARD_POOL = Object.keys(CARDS).filter((id) => ['common', 'uncommon', 'rare'].includes(CARDS[id].rarity));

export const RELICS = {
  brassCompass: { name: 'Brass Compass', glyph: 'compass', desc: 'Start each battle with 4 Block.' },
  ashenVial:    { name: 'Ashen Vial', glyph: 'vial', desc: 'The first enemy each battle starts with 3 Poison.' },
  emberLocket:  { name: 'Ember Locket', glyph: 'heart', desc: 'Heal 5 HP after every battle.' },
  surveyorsKit: { name: "Surveyor's Kit", glyph: 'map', desc: 'Draw 1 extra card on the first turn of each battle.' },
  warInk:       { name: 'War Ink', glyph: 'quill', desc: 'Start each battle with 1 Strength.' },
  paddedCoat:   { name: 'Padded Coat', glyph: 'shield', desc: 'Start each battle with 1 Dexterity.' },
  gildedAbacus: { name: 'Gilded Abacus', glyph: 'coin', desc: 'Gain 25% more gold from battles.' },
  thornBrooch:  { name: 'Thorn Brooch', glyph: 'briar', desc: 'Start each battle with 3 Thorns.' },
  secondBreakfast:{ name: 'Second Breakfast', glyph: 'cross', desc: 'Resting heals 15 more HP. Gain 8 max HP now.', maxHp: 8 },
  bottledFlame: { name: 'Bottled Flame', glyph: 'flame', desc: 'Gain 1 extra Energy on the first turn of each battle.' },
  cartographersSeal:{ name: "Cartographer's Seal", glyph: 'seal', desc: 'Card rewards offer 4 choices instead of 3.' },
  ironBookmark: { name: 'Iron Bookmark', glyph: 'book', desc: 'Retain up to 8 Block between turns.' },
  venomRing:    { name: 'Venom Ring', glyph: 'dart', desc: 'Your Poison applications apply 1 extra Poison.' },
  luckyCoin:    { name: 'Lucky Coin', glyph: 'coin', desc: 'Potions are 50% cheaper; gain a potion slot.', potionSlot: 1 },
  phoenixFeather:{ name: 'Phoenix Feather', glyph: 'phoenix', desc: 'The first time you would die, revive at 30% HP instead.' },
  warDrum:      { name: 'War Drum', glyph: 'echo', desc: 'Elites and the Boss start with 2 Vulnerable.' },
};
export const RELIC_POOL = Object.keys(RELICS);

export const POTIONS = {
  fireFlask:   { name: 'Fire Flask', glyph: 'flame', target: 'enemy', desc: 'Deal 20 damage to an enemy.', price: 45 },
  blockTonic:  { name: 'Block Tonic', glyph: 'shield', target: 'self', desc: 'Gain 14 Block.', price: 35 },
  energyDraught:{ name: 'Energy Draught', glyph: 'bolt', target: 'self', desc: 'Gain 2 Energy.', price: 40 },
  venomFlask:  { name: 'Venom Flask', glyph: 'vial', target: 'enemy', desc: 'Apply 10 Poison to an enemy.', price: 40 },
  swiftElixir: { name: 'Swift Elixir', glyph: 'wind', target: 'self', desc: 'Draw 3 cards.', price: 35 },
  mendingSalve:{ name: 'Mending Salve', glyph: 'cross', target: 'self', desc: 'Heal 14 HP.', price: 50 },
  strengthBrew:{ name: 'Strength Brew', glyph: 'stone', target: 'self', desc: 'Gain 2 Strength this battle.', price: 45 },
};
export const POTION_POOL = Object.keys(POTIONS);

// Enemy moves: {kind, dmg, hits, block, str, weak, vuln, frail, poison, addCard, heal, label}
// kind drives the intent icon: attack | defend | buff | debuff | attackDebuff | special
export const ENEMIES = {
  ashImp:     { name: 'Ash Imp', glyph: 'imp', color: '#e07a3d', hp: [16, 20], moves: [
    { kind: 'attack', dmg: 6 }, { kind: 'attack', dmg: 4, hits: 2 }, { kind: 'debuff', weak: 1 } ] },
  sootHound:  { name: 'Soot Hound', glyph: 'hound', color: '#8a7f72', hp: [22, 27], moves: [
    { kind: 'attack', dmg: 8 }, { kind: 'attack', dmg: 6 }, { kind: 'buff', str: 2 } ] },
  paperWraith:{ name: 'Paper Wraith', glyph: 'wraith', color: '#cfd6e4', hp: [18, 23], moves: [
    { kind: 'attackDebuff', dmg: 5, addCard: 'tornPage' }, { kind: 'debuff', frail: 1 }, { kind: 'attack', dmg: 9 } ] },
  cinderCultist:{ name: 'Cinder Cultist', glyph: 'cultist', color: '#b0413e', hp: [26, 32], moves: [
    { kind: 'buff', str: 2 }, { kind: 'attack', dmg: 7 }, { kind: 'attack', dmg: 7 }, { kind: 'attack', dmg: 11 } ] },
  inkSlime:   { name: 'Ink Slime', glyph: 'slime', color: '#4d6fa5', hp: [28, 36], moves: [
    { kind: 'attackDebuff', dmg: 6, addCard: 'ashChoked' }, { kind: 'defend', block: 8 }, { kind: 'attack', dmg: 10 } ] },
  tollTroll:  { name: 'Toll Troll', glyph: 'troll', color: '#6f9e5a', hp: [38, 46], moves: [
    { kind: 'attack', dmg: 11 }, { kind: 'defend', block: 10 }, { kind: 'attack', dmg: 8, hits: 2 } ] },
  thornDryad: { name: 'Thorn Dryad', glyph: 'dryad', color: '#57a773', hp: [30, 37], moves: [
    { kind: 'attackDebuff', dmg: 6, poison: 2 }, { kind: 'buff', str: 1, heal: 6 }, { kind: 'attack', dmg: 9 } ] },
  bellGargoyle:{ name: 'Bell Gargoyle', glyph: 'gargoyle', color: '#9a8fb0', hp: [42, 50], moves: [
    { kind: 'defend', block: 12 }, { kind: 'attack', dmg: 13 }, { kind: 'debuff', vuln: 2 } ] },
  mirrorMoth: { name: 'Mirror Moth', glyph: 'moth', color: '#d8b4d0', hp: [24, 30], moves: [
    { kind: 'attack', dmg: 5, hits: 3 }, { kind: 'debuff', weak: 2 }, { kind: 'attack', dmg: 10 } ] },
  furnaceKnight:{ name: 'Furnace Knight', glyph: 'knight', color: '#d95f43', hp: [48, 58], moves: [
    { kind: 'attack', dmg: 12 }, { kind: 'attackDebuff', dmg: 8, frail: 1 }, { kind: 'buff', str: 2 }, { kind: 'attack', dmg: 15 } ] },
  // elites
  ledgerRevenant:{ name: 'Ledger Revenant', glyph: 'wraith', color: '#e8d44d', hp: [78, 88], elite: true, moves: [
    { kind: 'attackDebuff', dmg: 9, addCard: 'dread' }, { kind: 'attack', dmg: 8, hits: 2 }, { kind: 'buff', str: 3 }, { kind: 'attack', dmg: 16 } ] },
  pyreHydra:  { name: 'Pyre Hydra', glyph: 'hydra', color: '#c94f6d', hp: [92, 104], elite: true, moves: [
    { kind: 'attack', dmg: 6, hits: 3 }, { kind: 'attackDebuff', dmg: 10, poison: 3 }, { kind: 'buff', heal: 10, str: 1 }, { kind: 'attack', dmg: 18 } ] },
  cartographGolem:{ name: 'The Unmapped Golem', glyph: 'golem', color: '#7fb3b0', hp: [105, 118], elite: true, moves: [
    { kind: 'defend', block: 16 }, { kind: 'attack', dmg: 15 }, { kind: 'debuff', weak: 2, frail: 1 }, { kind: 'attack', dmg: 10, hits: 2 } ] },
  // boss
  ashArchivist:{ name: 'The Ash Archivist', glyph: 'archivist', color: '#f2e3c6', hp: [158, 168], boss: true, moves: [
    { kind: 'attackDebuff', dmg: 11, addCard: 'ashChoked' },
    { kind: 'attack', dmg: 9, hits: 2 },
    { kind: 'debuff', weak: 2, vuln: 1 },
    { kind: 'attack', dmg: 19 },
    { kind: 'buff', str: 2, block: 12 } ],
    enragedMoves: [
    { kind: 'attack', dmg: 12, hits: 2 },
    { kind: 'attackDebuff', dmg: 14, addCard: 'dread' },
    { kind: 'attack', dmg: 22 },
    { kind: 'buff', str: 3, heal: 12 } ] },
};

export const ENCOUNTERS = {
  early: [['ashImp'], ['ashImp', 'ashImp'], ['sootHound'], ['paperWraith'], ['inkSlime'], ['ashImp', 'paperWraith']],
  mid: [['cinderCultist'], ['tollTroll'], ['thornDryad', 'ashImp'], ['mirrorMoth', 'sootHound'], ['inkSlime', 'paperWraith'], ['bellGargoyle']],
  late: [['furnaceKnight'], ['bellGargoyle', 'mirrorMoth'], ['thornDryad', 'cinderCultist'], ['tollTroll', 'ashImp'], ['furnaceKnight', 'paperWraith']],
  elite: [['ledgerRevenant'], ['pyreHydra'], ['cartographGolem']],
  boss: [['ashArchivist']],
};

export const EVENTS = [
  { id: 'shrine', name: 'Shrine of the First Map', glyph: 'seal',
    text: 'A stone atlas lies open, its pages blank. An offering bowl smoulders beside it.',
    choices: [
      { label: 'Offer 40 gold', detail: 'Gain a random relic.', needsGold: 40, effect: 'relicForGold' },
      { label: 'Trace the blank page', detail: 'Upgrade a random card.', effect: 'upgradeRandom' },
      { label: 'Leave', detail: 'Nothing happens.', effect: 'nothing' } ] },
  { id: 'fountain', name: 'The Ink Fountain', glyph: 'drop',
    text: 'Black water bubbles up, smelling of iron and rain. It might mend you. It might rewrite you.',
    choices: [
      { label: 'Drink deeply', detail: 'Heal 25% of max HP.', effect: 'healQuarter' },
      { label: 'Dip your deck', detail: 'Remove a card from your deck.', effect: 'removeCard' },
      { label: 'Bottle some', detail: 'Gain a random potion.', effect: 'potion' } ] },
  { id: 'gambler', name: 'The Ash Gambler', glyph: 'coin',
    text: '"Double or nothing, cartographer. The ash decides." He flips a coin of black glass.',
    choices: [
      { label: 'Wager 50 gold', detail: '50%: gain 120 gold. Else lose the wager.', needsGold: 50, effect: 'gamble' },
      { label: 'Walk away', detail: 'Keep your gold.', effect: 'nothing' } ] },
  { id: 'library', name: 'Burning Library', glyph: 'book',
    text: 'Shelves burn in perfect silence. One book is still readable — for about ten seconds.',
    choices: [
      { label: 'Grab the book', detail: 'Take 8 damage. Add a random rare card.', effect: 'rareForHp' },
      { label: 'Warm your hands', detail: 'Heal 10 HP.', effect: 'heal10' } ] },
  { id: 'forge', name: 'Abandoned Forge', glyph: 'axe',
    text: 'The coals are still hot. Someone left in a hurry — or was taken.',
    choices: [
      { label: 'Reforge a card', detail: 'Upgrade a card of your choice.', effect: 'upgradeChoice' },
      { label: 'Melt down a card', detail: 'Remove a card, gain 60 gold.', effect: 'removeForGold' } ] },
  { id: 'mirror', name: 'Mirror of Routes', glyph: 'eye',
    text: 'Every road you did not take reflects back at you, patiently.',
    choices: [
      { label: 'Step through', detail: 'Duplicate a random card in your deck.', effect: 'duplicateRandom' },
      { label: 'Shatter it', detail: 'Gain 7 max HP. Take 5 damage.', effect: 'maxHpForHp' } ] },
];
