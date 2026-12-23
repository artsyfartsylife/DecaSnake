import assert from 'node:assert/strict';
import * as G from '../js/game.js';
const C = G.COLS;
const mk = (vals) => vals.map((v, i) => ({ id: 'c' + i, v, gone: false }));
const fill = (head, n = G.SIZE, v = 9) => mk([...head, ...Array(n - head.length).fill(v)]);

// touching: across, down, diagonal; not across a row edge
assert.ok(G.touching(0, 1) && G.touching(0, C) && G.touching(0, C + 1));
assert.ok(!G.touching(C - 1, C), 'row end and next row start do not touch');
assert.ok(!G.touching(0, 2));

// add: 1 + 4 + 3 + 2 in a bent line
{
  const cells = fill([1, 4, 8, 8, 8, 8, 8, 8, 8, 3, 8, 8, 8, 8, 8, 8, 2]);
  assert.deepEqual(G.checkChain(cells, [0, 1, 9, 16], 'add-easy'), { ok: true, sum: 10 });
  assert.equal(G.checkChain(cells, [0], 'add-easy').reason, 'short');
  assert.equal(G.checkChain(cells, [0, 2], 'add-easy').reason, 'apart');
  assert.equal(G.checkChain(cells, [0, 1, 0], 'add-easy').reason, 'bad');
  assert.equal(G.checkChain(cells, [1, 2], 'add-easy').reason, 'over');
  assert.equal(G.checkChain(cells, [0, 1], 'add-easy').reason, 'under');
}
// mix: 7 + 5 - 2 = 10 (goes over first)
{
  const cells = fill([7, 5, -2]);
  assert.equal(G.checkChain(cells, [0, 1], 'mix-easy').reason, 'over');
  assert.deepEqual(G.checkChain(cells, [0, 1, 2], 'mix-easy'), { ok: true, sum: 10 });
  assert.deepEqual(G.findChain(cells, 'mix-easy'), [0, 1, 2]);
}
// subtract counts down: 10 - 3 - 5 - 2 = 0; Hard starts at 100
{
  const cells = fill([3, 5, 2, 6]);
  assert.equal(G.aimOf('sub-easy'), 10);
  assert.equal(G.aimOf('sub-hard'), 100);
  assert.ok(G.checkChain(cells, [0, 1, 2], 'sub-medium').ok);
  assert.equal(G.checkChain(cells, [0, 1], 'sub-medium').reason, 'under');
  assert.equal(G.checkChain(cells, [1, 2, 3], 'sub-medium').reason, 'over', 'past zero');
  const hund = fill([40, 30, 20, 10], G.SIZE, 90);
  assert.ok(G.checkChain(hund, [0, 1, 2, 3], 'sub-hard').ok);
  assert.ok(G.findChain(hund, 'sub-hard'));
}
// times: count up by the table's number to the big number, then pairs
{
  const cells = fill([3, 3, 3, 3, 8, 24], G.SIZE, 1);
  const count = { aim: 12, count: true };
  const r = G.checkChain(cells, [0, 1, 2, 3], 'times-3', count);
  assert.ok(r.ok);
  assert.deepEqual(r.fact, { n: 3, k: 4, p: 12, count: true });
  assert.equal(G.checkChain(cells, [0, 1, 2], 'times-3', count).reason, 'under');
  assert.equal(G.checkChain(cells, [0, 1, 2, 3], 'times-3', { aim: 9, count: true }).reason, 'over');
  assert.equal(G.checkChain(cells, [2, 3, 4], 'times-3', count).reason, 'notTable');
  const pair = { aim: 24, count: false };
  assert.ok(G.checkChain(cells, [3, 4], 'times-3', pair).ok, '3 x 8 = 24');
  assert.ok(G.checkChain(cells, [4, 3], 'times-3', pair).ok, 'any order');
  assert.equal(G.checkChain(cells, [2, 3], 'times-3', pair).reason, 'notFact');
  assert.equal(G.checkChain(cells, [2, 3, 4], 'times-3', pair).reason, 'long');
  assert.equal(G.checkChain(cells, [0], 'times-3', pair).reason, 'short');
  // stages 1 and 2 count up, 3 and on use pairs
  assert.ok(G.isCounting('times-3', 1) && G.isCounting('times-3', 2));
  assert.ok(!G.isCounting('times-3', 3));
  assert.ok(!G.isCounting('add-easy', 1));
  // easiest tables first
  assert.deepEqual(G.TABLES.slice(0, 5), [2, 5, 10, 3, 4]);
}

// boards: right size, sums are a multiple of 10, red numbers where they belong
for (const m of G.ALL_MODES) {
  for (let s = 1; s <= 40; s++) {
    const st = G.newRound(m, 1, s * 977);
    assert.equal(st.cells.length, G.SIZE, m);
    const vals = st.cells.map((c) => c.v);
    const k = G.kindOf(m);
    if (k === 'times') {
      const n = G.tableOf(m);
      // only numbers 1 to 12, mostly the table's number, and a big number to make
      assert.ok(vals.every((v) => v >= 1 && v <= 12), m);
      assert.ok(vals.filter((v) => v === n).length >= 30, m + ' mostly the table');
      assert.ok(st.goal.count && st.goal.aim % n === 0 && st.goal.aim / n >= 2 && st.goal.aim / n <= G.MAX_COUNT, m + ' count aim');
      assert.equal(G.hintFor(st).length, st.goal.aim / n, m + ' hint counts up');
      const p3 = G.newRound(m, 3, s * 977);
      const pv = p3.cells.map((c) => c.v);
      assert.ok(pv.every((v) => v >= 1 && v <= 12), m);
      assert.ok(!p3.goal.count && p3.goal.aim >= 1, m + ' pair aim');
      const h = G.hintFor(p3);
      assert.equal(pv[h[0]] * pv[h[1]], p3.goal.aim, m + ' hint pair');
      assert.ok(pv[h[0]] === n || pv[h[1]] === n, m + ' hint uses the table');
    } else {
      const aim = G.aimOf(m);
      assert.equal(vals.reduce((a, b) => a + b, 0) % aim, 0, m + ' sum');
      if (m === 'sub-hard') assert.ok(vals.every((v) => v % 10 === 0 && v >= 10 && v <= 90), m + ' tens ' + vals);
      else assert.ok(vals.every((v) => v !== 0 && v <= 9 && v >= -5), m + ' range ' + vals);
      const negs = vals.filter((v) => v < 0).length;
      if (k !== 'mix') assert.equal(negs, 0, m);
      else assert.ok(negs >= 4, m + ' has red numbers');
      assert.ok(G.findChain(st.cells, m), m + ' has a ten');
    }
  }
}

// pairs board: every other number sits next to a table number
for (let s = 1; s <= 20; s++) {
  const vals = G.pairBoard(G.rng(s), 7);
  assert.equal(vals.length, G.SIZE);
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] === 7) continue;
    const near = vals.some((v, j) => v === 7 && G.touching(i, j));
    assert.ok(near, 'a partner for ' + vals[i]);
  }
}

// play leaves empty spots; nothing else moves; reaching the goal wins at once
{
  const st = G.newRound('add-easy', 1, 7);
  st.cells = fill([6, 4, 2, 8], 4);
  st.target = 20;
  const ids = st.cells.map((c) => c.id);
  const res = G.play(st, [0, 1]);
  assert.ok(res.ok && !res.win);
  assert.equal(res.points, 10);
  assert.deepEqual(st.cells.map((c) => c.id), ids);
  assert.ok(st.cells[0].gone && st.cells[1].gone);
  assert.ok(!G.won(st));
  const res2 = G.play(st, [2, 3]);
  assert.ok(res2.win);
  assert.ok(G.won(st) && st.finished);
}
// longer chains score more, and in Mix a lot more; facts score 15
assert.equal(G.pointsFor(2, 'add-easy'), 10);
assert.equal(G.pointsFor(4, 'add-hard'), 20);
assert.equal(G.pointsFor(4, 'sub-easy'), 20);
assert.deepEqual([2, 3, 4, 5, 6, 8].map((n) => G.pointsFor(n, 'mix-hard')), [10, 20, 35, 55, 80, 145]);
assert.equal(G.pointsFor(2, 'times-7'), 15);
assert.equal(G.pointsFor(4, 'times-7', true), 20, 'count-up: 5 per number');

// times: playing picks the next big number; shuffle keeps pairs touching
for (const stage of [1, 3]) {
  const st = G.newRound('times-6', stage, 11);
  const first = st.goal.aim;
  const res = G.play(st, G.hintFor(st));
  assert.ok(res.ok, 'stage ' + stage);
  assert.equal(res.fact.p, first);
  assert.equal(res.points, stage === 1 ? 5 * (first / 6) : 15);
  assert.ok(st.goal.aim > 0);
  const before = st.cells.filter((c) => !c.gone).map((c) => c.v).sort((a, b) => a - b);
  assert.ok(G.shuffle(st));
  assert.deepEqual(st.cells.map((c) => c.v).sort((a, b) => a - b), before);
  assert.ok(st.cells.every((c) => !c.gone));
  assert.ok(G.hintFor(st), 'something to make after a shuffle');
  assert.equal(st.shuffles, G.shufflesFor('times-6') - 1);
}
// stuck when nothing on the board makes a big number
{
  const st = G.newRound('times-4', 3, 5);
  for (const c of st.cells) c.v = 7;
  G.pickAim(st);
  assert.equal(st.goal.aim, 0);
  assert.ok(G.stuck(st));
}
{
  const st = G.newRound('mix-medium', 1, 12);
  G.play(st, G.findChain(st.cells, st.mode));
  const n = st.cells.filter((c) => !c.gone).length;
  assert.ok(G.shuffle(st));
  assert.equal(st.cells.length, n);
}
// jumping across empty spots in a straight line
{
  const C = G.COLS;
  const cells = Array.from({ length: G.SIZE }, () => G.cell(5));
  // 9 at row 1, col 5; the spot below it is empty; 1 at row 3, col 5
  cells[C + 5].v = 9;
  cells[2 * C + 5].gone = true;
  cells[3 * C + 5].v = 1;
  assert.ok(G.linked(cells, C + 5, 3 * C + 5), 'straight down across a gap');
  assert.deepEqual(G.gapOf(cells, C + 5, 3 * C + 5), [2 * C + 5]);
  assert.ok(G.checkChain(cells, [C + 5, 3 * C + 5], 'add-easy').ok);
  assert.ok(!G.linked(cells, C + 5, 4 * C + 5), 'a number in the way blocks the jump');
  // across a row with two empty spots
  cells[1].gone = cells[2].gone = true;
  cells[0].v = 4; cells[3].v = 6;
  assert.ok(G.linked(cells, 0, 3));
  assert.deepEqual(G.gapOf(cells, 3, 0), [2, 1]);
  // not across a diagonal gap
  cells[C * 5 + 1].gone = true;
  assert.ok(!G.linked(cells, C * 4, C * 6 + 2));
  // a row jump never wraps to the next row
  assert.ok(!G.linked(cells, C - 1, C));
  // hints and the stuck check see jumps too
  const lone = Array.from({ length: G.SIZE }, () => ({ ...G.cell(9), gone: true }));
  lone[5].gone = false; lone[5].v = 9;
  lone[5 + 4 * C].gone = false; lone[5 + 4 * C].v = 1;
  assert.deepEqual(G.findChain(lone, 'add-easy'), [5, 5 + 4 * C]);
}
console.log('game ok');
