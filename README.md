# cinder-cartographer

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/lanyu05232000-tech/cinder-cartographer/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/lanyu05232000-tech/cinder-cartographer/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Cinder Cartographer** — a complete roguelike deckbuilder in the browser. Chart the Ashen Reaches on a branching 13-floor map (battles, elites, rests, shops, events, treasure, and the Ash Archivist boss), build a deck from 40+ cards across three rarities, and fight turn-based battles with energy, a fanned hand, draw/discard/exhaust piles, Block, telegraphed enemy intents, and status effects (Vulnerable, Weak, Poison, Strength, Dexterity, Frail, Thorns). Two heroes with different starter decks and passives, 16 relics with real effects, potions, card rewards (pick 1 of 3 or skip), upgrades and removals at rests and shops, three elites, a two-phase enraging boss, seeded runs (custom or daily seed), two difficulties, run stats and score, keyboard + mouse/touch controls, and synthesized WebAudio sound — all original code, art and names, no external assets.

Click a card then a target, or use keys `1`–`9` to play cards, `E` to end the turn, `D` for the deck viewer, `M` to mute, `Esc` to cancel.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Headless balance checks (engine unit assertions + greedy-AI full-run simulation across seeds):

```sh
node tests/sim.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=dtb0t3pr&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
