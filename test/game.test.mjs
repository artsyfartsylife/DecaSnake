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
// times: 3, 8, 24 in any order, must be from the table being played
{
  assert.ok(G.isFact([3, 8, 24], 3));
  assert.ok(G.isFact([24, 8, 3], 3));
  assert.ok(G.isFact([8, 24, 3], 3));
  assert.equal(G.isFact([3, 8, 24], 4), null, '3 x 8 is not in the 4 table');
  assert.ok(G.isFact([4, 4, 16], 4));
  assert.equal(G.isFact([3, 8, 25], 3), null);
  const cells = fill([3, 8, 24], G.SIZE, 1);
  assert.ok(G.checkChain(cells, [0, 1, 2], 'times-3').ok);
  assert.ok(G.checkChain(cells, [2, 1, 0], 'times-3').ok);
  assert.equal(G.checkChain(cells, [0, 1], 'times-3').reason, 'short');
  assert.equal(G.checkChain(cells, [0, 1, 2, 3], 'times-3').reason, 'long');
  assert.equal(G.checkChain(cells, [0, 1, 2], 'times-4').reason, 'notFact');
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
      // every number belongs to the table, and a whole fact touches somewhere
      assert.ok(vals.every((v) => v >= 1 && v <= n * 12), m);
      assert.ok(G.findChain(st.cells, m), m + ' has a fact');
      const { facts, extra } = G.regroup(vals, n);
      assert.equal(facts.length, G.SIZE / 3, m + ' splits into whole facts');
      assert.equal(extra.length, 0);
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

// tiling: facts are laid along touching paths of three
{
  const r = G.rng(5);
  const paths = G.tile(r, Array.from({ length: G.SIZE }, (_, i) => i));
  assert.equal(paths.length, G.SIZE / 3);
  for (const [a, b, c] of paths) assert.ok(G.touching(a, b) && G.touching(b, c));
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
assert.equal(G.pointsFor(3, 'times-7'), 15);

// shuffle closes gaps; times shuffle keeps whole facts touching
{
  const st = G.newRound('times-6', 1, 11);
  // clear the first fact found, then shuffle
  const ch = G.findChain(st.cells, st.mode);
  G.play(st, ch);
  const before = st.cells.filter((c) => !c.gone).map((c) => c.v).sort((a, b) => a - b);
  assert.ok(G.shuffle(st));
  assert.equal(st.cells.length, G.SIZE - 3);
  assert.deepEqual(st.cells.map((c) => c.v).sort((a, b) => a - b), before);
  assert.ok(st.cells.every((c) => !c.gone));
  assert.ok(G.findChain(st.cells, st.mode));
  assert.equal(st.shuffles, G.shufflesFor('times-6') - 1);
}
{
  const st = G.newRound('mix-medium', 1, 12);
  G.play(st, G.findChain(st.cells, st.mode));
  const n = st.cells.filter((c) => !c.gone).length;
  assert.ok(G.shuffle(st));
  assert.equal(st.cells.length, n);
}
// regroup finds facts in a loose bag
{
  const { facts, extra } = G.regroup([3, 8, 24, 3, 3, 9, 5], 3);
  assert.equal(facts.length, 2);
  assert.deepEqual(extra.sort((a, b) => a - b), [5]);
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
