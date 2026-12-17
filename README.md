# Deca Snake

A math game for iPhone (works as a home screen app). Drag your finger through
numbers that touch to make 10, with plus, minus (red numbers take away) or
both, or build times facts from x2 up to x12, like 3, 8 and 24.

Slide back along your line to drop numbers off.

- Play: https://artsyfartsylife.github.io/DecaSnake/
- Rules: `js/game.js`. Screens: `js/main.js`.
- Tests: `node test/game.test.mjs`; UI smoke test needs jsdom:
  `JSDOM_FROM=/path/with/node_modules/x.js node test/ui.smoke.mjs`
- Goals: `node tools/sim.mjs`
- Icons: `python3 tools/make-icons.py icons`

Piano: Salamander Grand Piano by Alexander Holm, CC BY 3.0.
