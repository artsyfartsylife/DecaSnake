// Plays many rounds with a so-so player to set the points goals.
// node tools/sim.mjs [rounds]
import * as G from '../js/game.js';
const N = +process.argv[2] || 200;
function randomChain(cells, mode, r) {
  const starts = cells.map((_, i) => i).filter((i) => G.live(cells, i)).sort(() => r() - 0.5);
  for (const s of starts.slice(0, 12)) {
    const sub = cells.map((c, i) => (i === s ? c : c));
    // try chains from this start using findChain on a view that hides earlier starts
    const view = cells.map((c, i) => (i < s ? { ...c, gone: true } : c));
    const ch = G.findChain(view, mode, { budget: 20000 });
    if (ch && ch[0] === s) return ch;
  }
  return G.findChain(cells, mode);
}
const runs = G.ALL_MODES.flatMap((m) => (G.kindOf(m) === 'times' ? [[m, 1], [m, G.COUNT_STAGES + 1]] : [[m, 1]]));
for (const [mode, stage] of runs) {
  const scores = [], clears = [], firstShuffle = [];
  for (let k = 0; k < N; k++) {
    const st = G.newRound(mode, stage, 1000 + k);
    st.target = 1e9;
    const r = G.rng(77 + k);
    let guard = 0;
    while (!st.finished && guard++ < 400) {
      const ch = G.kindOf(mode) === 'times' ? G.hintFor(st) : randomChain(st.cells, mode, r);
      if (!ch) {
        if (st.shuffles === G.shufflesFor(mode)) firstShuffle.push(st.score);
        if (!G.shuffle(st)) break;
        continue;
      }
      const res = G.play(st, ch);
      if (!res.ok) throw new Error('bad chain ' + mode);
    }
    scores.push(st.score);
    clears.push(G.leftCount(st) === 0 ? 1 : 0);
  }
  scores.sort((a, b) => a - b);
  const q = (p) => scores[Math.floor(p * (scores.length - 1))];
  const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : '-');
  const goal = G.targetFor(mode, stage);
  console.log((mode + ' s' + stage).padEnd(16), 'p10', q(0.1), 'p25', q(0.25), 'med', q(0.5), 'goal', goal, 'reachPct', Math.round(scores.filter((x) => x >= goal).length / scores.length * 100), 'clear%', Math.round(clears.reduce((a,b)=>a+b,0) / clears.length * 100), 'before1stShuffle', avg(firstShuffle));
}
