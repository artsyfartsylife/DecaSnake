// Deca Snake rules. Pure logic, no screen code, so it can be tested in node.
//
// The board is a list of cells read left to right, top to bottom, COLS to a
// row. A cell is { id, v (the number, can be below zero), gone (cleared) }.
// Drag through numbers that touch (across, up and down, or diagonally),
// or that share a row or column with only empty spots between them.
//
// Four kinds of play, each with its own levels:
//   add   make exactly 10 with numbers 1 to 9         (Easy, Medium, Hard)
//   sub   count down from 10 (Hard: 100) to exactly 0  (Easy, Medium, Hard)
//   mix   some tens need a red number, some don't     (Easy, Medium, Hard)
//   times one table at a time toward a big number: count up by 3s to 12,
//         later two numbers like 3 and 8 for 24       (x2 through x12)
//
// A finished chain clears and leaves empty spots, so nothing else moves.
// Shuffle closes the gaps and mixes what's left. Reach the points goal to
// pass.

export const COLS = 7;
export const ROWS = 9;
export const SIZE = COLS * ROWS;
export const VER = 3;

export const KINDS = ['add', 'sub', 'mix', 'times'];
export const LEVELS = ['easy', 'medium', 'hard'];
// easiest tables first: 2s, 5s and 10s, then 3s and 4s, then the rest
export const TABLES = [2, 5, 10, 3, 4, 6, 7, 8, 9, 11, 12];
export const MODES = {
  add: LEVELS.map((l) => 'add-' + l),
  sub: LEVELS.map((l) => 'sub-' + l),
  mix: LEVELS.map((l) => 'mix-' + l),
  times: TABLES.map((n) => 'times-' + n),
};
export const ALL_MODES = KINDS.flatMap((k) => MODES[k]);
export const kindOf = (mode) => String(mode).split('-')[0];
export const levelOf = (mode) => String(mode).split('-')[1];
export const tableOf = (mode) => +String(mode).split('-')[1];

export const CHAIN_BASE = 10; // a ten made of two numbers
export const CHAIN_EXTRA = 5; // each number past two
export const FACT_POINTS = 15; // one times fact
export const LONG_CHAIN = 4; // numbers in a ten that gets a cheer

// Subtract counts down: start at 10 (or 100 on Hard) and take numbers away
// until it hits 0. Every other sum mode builds up to 10.
export const aimOf = (mode) => (mode === 'sub-hard' ? 100 : 10);
export const isCountdown = (mode) => kindOf(mode) === 'sub';

// Small numbers come up more on easier levels. 9s are rare, since a 9 can
// only go with a 1.
const WEIGHTS = {
  easy: [0, 20, 19, 18, 15, 12, 7, 4, 3, 1],
  medium: [0, 17, 16, 15, 14, 12, 9, 7, 5, 2],
  hard: [0, 13, 13, 12, 12, 11, 10, 9, 7, 3],
};
// How far over 10 a take-away ten goes before its red number(s) bring it back.
const OVER = { easy: [1, 3], medium: [1, 5], hard: [2, 8] };
const SHUFFLES = { add: 4, sub: 4, mix: 4, times: 3 };
// Points goals, set from play-throughs of a so-so player (tools/sim.mjs).
const GOALS = {
  'add-easy': 230, 'add-medium': 240, 'add-hard': 240,
  'sub-easy': 230, 'sub-medium': 240, 'sub-hard': 240,
  'mix-easy': 360, 'mix-medium': 370, 'mix-hard': 380,
  times: 240,
  'times-count': 150,
};
export function targetFor(mode, stage = 1) {
  const s = Math.max(1, stage) - 1;
  const g = isCounting(mode, stage) ? GOALS['times-count'] : GOALS[mode] || GOALS[kindOf(mode)];
  return Math.min(g + s * 2, g + 20);
}
export const shufflesFor = (mode) => SHUFFLES[kindOf(mode)];

// ---- random numbers (seeded so a board can be rebuilt and tested) ----------
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
function mixUp(r, a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let nextId = 1;
export function setIdBase(n) {
  nextId = Math.max(nextId, n);
}
export const cell = (v) => ({ id: nextId++, v, gone: false });

// ---- grid ------------------------------------------------------------------
export const rowOf = (i) => Math.floor(i / COLS);
export const colOf = (i) => i % COLS;
export function touching(a, b) {
  if (a === b || a < 0 || b < 0) return false;
  return Math.abs(rowOf(a) - rowOf(b)) <= 1 && Math.abs(colOf(a) - colOf(b)) <= 1;
}
const NEAR = [-COLS - 1, -COLS, -COLS + 1, -1, 1, COLS - 1, COLS, COLS + 1];
function around(i, n) {
  const out = [];
  for (const d of NEAR) {
    const j = i + d;
    if (j >= 0 && j < n && touching(i, j)) out.push(j);
  }
  return out;
}
export const live = (cells, i) => i >= 0 && i < cells.length && !!cells[i] && !cells[i].gone;
// The spots strictly between a and b when they share a row or a column,
// else null.
export function between(a, b) {
  if (a === b || a < 0 || b < 0) return null;
  let d;
  if (rowOf(a) === rowOf(b)) d = 1;
  else if (colOf(a) === colOf(b)) d = COLS;
  else return null;
  const out = [];
  const step = b > a ? d : -d;
  for (let j = a + step; j !== b; j += step) out.push(j);
  return out;
}
// Two numbers link when they touch, or when they share a row or a column
// with only empty spots between them (the empty spots count as 0).
export function linked(cells, a, b) {
  if (touching(a, b)) return true;
  const gap = between(a, b);
  return !!gap && gap.length > 0 && gap.every((j) => !live(cells, j));
}
// The empty spots a link jumps over (none when the two touch).
export const gapOf = (cells, a, b) => (touching(a, b) ? [] : between(a, b) || []);
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
function neighbours(cells, i) {
  const out = around(i, cells.length).filter((j) => live(cells, j));
  // the first number past a run of empty spots, straight up, down, left or right
  const r = rowOf(i), c = colOf(i);
  for (const [dr, dc] of DIRS) {
    let rr = r + dr, cc = c + dc, skipped = 0;
    while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) {
      const j = rr * COLS + cc;
      if (j >= cells.length) break;
      if (live(cells, j)) {
        if (skipped) out.push(j);
        break;
      }
      skipped++;
      rr += dr;
      cc += dc;
    }
  }
  return out;
}

// ---- numbers for the sum games ---------------------------------------------
export function digit(r, level = 'medium', max = 9) {
  const w = WEIGHTS[level];
  let tot = 0;
  for (let d = 1; d <= max; d++) tot += w[d];
  let x = r() * tot;
  for (let d = 1; d <= max; d++) {
    x -= w[d];
    if (x < 0) return d;
  }
  return 1;
}
// k numbers from lo to 9 that add up to total
function split(r, k, total, lo = 1) {
  const g = Array(k).fill(lo);
  for (let left = total - k * lo; left > 0; ) {
    const i = Math.floor(r() * k);
    if (g[i] < 9) {
      g[i]++;
      left--;
    }
  }
  return g;
}
// One set of numbers 1 to 9 that adds up to exactly 10.
function addGroup(r, level) {
  const g = [];
  let rem = 10;
  const w = WEIGHTS[level];
  while (rem > 0) {
    const close = g.length && r() < 0.45 * Math.min(1, w[rem] / w[4]);
    const d = close ? rem : digit(r, level, Math.min(9, rem - (g.length ? 0 : 1)));
    g.push(d);
    rem -= d;
  }
  return g;
}
// One set that goes over 10 and comes back with red numbers: 7, 5, -2.
function subGroup(r, level) {
  const [lo, hi] = OVER[level];
  const k = lo + Math.floor(r() * (hi - lo + 1));
  const negs = level === 'hard' && k >= 4 && r() < 0.5 ? split(r, 2, k).map((x) => -x) : [-k];
  if (negs.some((x) => x < -5)) return subGroup(r, level);
  const total = 10 + k;
  const ups = level === 'easy' || total > 15 ? 2 : r() < 0.6 ? 2 : 3;
  if (total > 18 || total < ups * 2) return subGroup(r, level);
  return [...split(r, ups, total, 2), ...negs];
}
function groupFor(r, kind, level) {
  if (kind === 'add' || kind === 'sub') return addGroup(r, level);
  return r() < 0.5 ? addGroup(r, level) : subGroup(r, level);
}
// A board of n numbers built from sets that each add up to 10, then mixed, so
// the whole board adds up to a multiple of 10 and a full clear is possible.
export function sumBoard(r, kind, level, n = SIZE) {
  // Subtract Hard takes tens away from 100: the same sets, times ten.
  if (kind === 'sub' && level === 'hard') return sumBoard(r, 'add', 'medium', n).map((v) => v * 10);
  if (kind === 'sub') level = level === 'easy' ? 'easy' : 'hard';
  const vals = [];
  while (vals.length < n) {
    const left = n - vals.length;
    if (left <= 4) {
      // finish with one last set of exactly the right size
      if (kind === 'mix' && left >= 3) {
        const k = 1 + Math.floor(r() * 3);
        vals.push(...split(r, left - 1, 10 + k, 2), -k);
      } else vals.push(...split(r, left, 10));
      break;
    }
    let g = groupFor(r, kind, level);
    for (let t = 0; t < 40 && (g.length > left || left - g.length === 1); t++) g = groupFor(r, kind, level);
    if (g.length > left || left - g.length === 1) g = split(r, Math.min(left, 3), 10);
    vals.push(...g);
  }
  return mixUp(r, vals);
}

// ---- times tables -----------------------------------------------------------
// Times play works one table at a time, toward a big number shown at the top.
// Stages 1 and 2 count up: drag 3s until they make 12 (3 + 3 + 3 + 3, so
// 4 × 3 = 12). From stage 3 on, drag two numbers that multiply to it.
// st.goal holds the big number: { aim, count } (count is true while counting).
export const COUNT_STAGES = 2;
export const COUNT_POINTS = 5; // each number in a count-up
export const MAX_COUNT = 6; // longest count-up asked for
export const isCounting = (mode, stage) => kindOf(mode) === 'times' && stage <= COUNT_STAGES;
const ONE_TO_12 = Array.from({ length: 12 }, (_, i) => i + 1);

// Count-up board: about two thirds of it is the table's own number, the rest
// other numbers from 1 to 12.
export function countBoard(r, n, size = SIZE) {
  const others = ONE_TO_12.filter((v) => v !== n);
  return Array.from({ length: size }, () => (r() < 0.66 ? n : pick(r, others)));
}
// The multipliers for one board: 1 to 12 and 2 to 12 again, mixed, so each
// one shows up about twice.
function multipliers(r, count) {
  const bag = [];
  while (bag.length < count) bag.push(...mixUp(r, [...ONE_TO_12, ...ONE_TO_12.slice(1)]));
  return bag.slice(0, count);
}
// Cover spots 0 .. count-1 with touching twos. Returns a list of pairs.
function dominoes(r, count, size) {
  for (let t = 0; t < 40; t++) {
    const free = new Set(Array.from({ length: count }, (_, i) => i));
    const out = [];
    let ok = true;
    for (let a = 0; a < count && ok; a++) {
      if (!free.has(a)) continue;
      free.delete(a);
      const opts = around(a, size).filter((b) => free.has(b));
      if (!opts.length) ok = false;
      else {
        const b = pick(r, opts);
        free.delete(b);
        out.push([a, b]);
      }
    }
    if (ok) return out;
  }
  return Array.from({ length: count / 2 }, (_, k) => [2 * k, 2 * k + 1]);
}
// Lay pairs of numbers on touching spots, then any leftovers after them.
function layPairs(r, pairs, extra, size = SIZE) {
  const used = pairs.length * 2;
  const spots = dominoes(r, used, size);
  const vals = Array(used + extra.length);
  pairs.forEach((p, k) => {
    const two = r() < 0.5 ? p : [p[1], p[0]];
    vals[spots[k][0]] = two[0];
    vals[spots[k][1]] = two[1];
  });
  extra.forEach((v, j) => (vals[used + j] = v));
  return vals;
}
// Two-number board: every number of the table sits next to a partner, so
// n × k is always close by.
export function pairBoard(r, n, size = SIZE) {
  const ks = multipliers(r, Math.floor(size / 2));
  return layPairs(r, ks.map((k) => [n, k]), size % 2 ? [n] : [], size);
}
// Sort what is left back into pairs: each other number with a table number.
function rePair(r, values, n) {
  const ns = values.filter((v) => v === n);
  const others = mixUp(r, values.filter((v) => v !== n));
  const pairs = [];
  while (ns.length && others.length) pairs.push([ns.pop(), others.pop()]);
  while (ns.length >= 2) pairs.push([ns.pop(), ns.pop()]);
  while (others.length >= 2) pairs.push([others.pop(), others.pop()]);
  return { pairs: mixUp(r, pairs), extra: [...ns, ...others] };
}
// A path of k touching table numbers (a count-up), or null.
function findCount(cells, n, k, budget = { n: 60000 }) {
  const go = (path, used) => {
    if (--budget.n <= 0) return null;
    if (path.length === k) return path.slice();
    for (const j of neighbours(cells, path[path.length - 1])) {
      if (used.has(j) || cells[j].v !== n) continue;
      path.push(j);
      used.add(j);
      const hit = go(path, used);
      path.pop();
      used.delete(j);
      if (hit) return hit;
    }
    return null;
  };
  for (let s = 0; s < cells.length; s++) {
    if (!live(cells, s) || cells[s].v !== n) continue;
    const hit = go([s], new Set([s]));
    if (hit) return hit;
    if (budget.n <= 0) return null;
  }
  return null;
}
// Two linked numbers that multiply to p, table numbers first, or null.
function findPair(cells, n, p) {
  let other = null;
  for (let a = 0; a < cells.length; a++) {
    if (!live(cells, a)) continue;
    for (const b of neighbours(cells, a)) {
      if (cells[a].v * cells[b].v !== p) continue;
      if (cells[a].v === n || cells[b].v === n) return [a, b];
      if (!other) other = [a, b];
    }
  }
  return other;
}
// Every big number this board can make right now.
export function aimsFor(cells, n, count) {
  const out = new Set();
  if (count) {
    for (let k = 2; k <= MAX_COUNT; k++) {
      if (!findCount(cells, n, k)) break;
      out.add(n * k);
    }
    return [...out];
  }
  for (let a = 0; a < cells.length; a++) {
    if (!live(cells, a)) continue;
    for (const b of neighbours(cells, a)) {
      const x = cells[a].v, y = cells[b].v;
      if (x === n || y === n) out.add(x * y);
    }
  }
  return [...out];
}
// Pick the next big number, a different one from last time where it can.
export function pickAim(st) {
  const n = tableOf(st.mode);
  const count = isCounting(st.mode, st.stage);
  let aims = aimsFor(st.cells, n, count);
  const last = st.goal ? st.goal.aim : 0;
  if (aims.length > 1) aims = aims.filter((a) => a !== last);
  // count-ups of 3 to 5 come up most
  if (count && aims.length > 2) aims = aims.concat(aims.filter((a) => a / n >= 3 && a / n <= 5));
  st.goal = { aim: aims.length ? pick(roundRng(st), aims) : 0, count };
  return st.goal;
}
// A chain that makes the big number, for the hint button.
function findTimes(cells, n, goal) {
  if (!goal || !goal.aim) return null;
  if (goal.count) return goal.aim % n ? null : findCount(cells, n, goal.aim / n);
  return findPair(cells, n, goal.aim);
}

// ---- chains ----------------------------------------------------------------
export const sumOf = (cells, chain) => chain.reduce((t, i) => t + cells[i].v, 0);

// Is this list of board spots a chain that clears in this mode?
export function checkChain(cells, chain, mode, goal) {
  if (chain.length < 2) return { ok: false, reason: 'short' };
  const seen = new Set();
  for (let k = 0; k < chain.length; k++) {
    const i = chain[k];
    if (!live(cells, i) || seen.has(i)) return { ok: false, reason: 'bad' };
    if (k && !linked(cells, chain[k - 1], i)) return { ok: false, reason: 'apart' };
    seen.add(i);
  }
  if (kindOf(mode) === 'times') {
    const g = goal || { aim: 0, count: false };
    const n = tableOf(mode);
    const vals = chain.map((i) => cells[i].v);
    if (g.count) {
      if (vals.some((v) => v !== n)) return { ok: false, reason: 'notTable' };
      const sum = vals.length * n;
      if (sum !== g.aim) return { ok: false, reason: sum > g.aim ? 'over' : 'under', sum };
      return { ok: true, fact: { n, k: vals.length, p: sum, count: true } };
    }
    if (chain.length > 2) return { ok: false, reason: 'long' };
    const p = vals[0] * vals[1];
    if (p !== g.aim) return { ok: false, reason: 'notFact', p };
    return { ok: true, fact: { a: vals[0], b: vals[1], p } };
  }
  const sum = sumOf(cells, chain);
  const aim = aimOf(mode);
  if (sum !== aim) return { ok: false, reason: sum > aim ? 'over' : 'under', sum };
  return { ok: true, sum };
}
// Mix rewards long chains more and more: 2 numbers 10, 3 → 20, 4 → 35,
// 5 → 55, 6 → 80. Add and Subtract give 5 more for each number past two.
export function pointsFor(n, mode, count = false) {
  const k = kindOf(mode);
  if (k === 'times') return count ? COUNT_POINTS * n : FACT_POINTS;
  if (k === 'mix') return 5 + (5 * n * (n - 1)) / 2;
  return CHAIN_BASE + Math.max(0, n - 2) * CHAIN_EXTRA;
}

// Find a chain that clears, starting from the top of the board. Shorter
// chains are found first from each start. Returns a list of spots, or null.
export function findChain(cells, mode, opts = {}) {
  if (kindOf(mode) === 'times') return findTimes(cells, tableOf(mode), opts.goal);
  const budget = { n: opts.budget || 200000 };
  const maxLen = opts.maxLen || 6;
  let lo = 0, hi = 0;
  for (const c of cells) if (!c.gone) {
    lo = Math.min(lo, c.v);
    hi = Math.max(hi, c.v);
  }
  const aim = aimOf(mode);
  for (let start = 0; start < cells.length; start++) {
    if (!live(cells, start)) continue;
    for (let len = 2; len <= maxLen; len++) {
      const hit = dfs(cells, [start], new Set([start]), cells[start].v, len, budget, lo, hi, aim);
      if (hit) return hit;
      if (budget.n <= 0) return null;
    }
  }
  return null;
}
function dfs(cells, path, used, sum, len, budget, lo, hi, aim) {
  if (--budget.n <= 0) return null;
  const steps = len - path.length;
  if (steps === 0) return sum === aim ? path.slice() : null;
  // can the steps left still land on the aim?
  if (sum + steps * lo > aim || sum + steps * hi < aim) return null;
  const last = path[path.length - 1];
  for (const j of neighbours(cells, last)) {
    if (used.has(j)) continue;
    path.push(j);
    used.add(j);
    const hit = dfs(cells, path, used, sum + cells[j].v, len, budget, lo, hi, aim);
    path.pop();
    used.delete(j);
    if (hit) return hit;
  }
  return null;
}
export const hasChain = (cells, mode, goal) => findChain(cells, mode, { goal }) !== null;
// The chain the hint button shows.
export const hintFor = (st) => findChain(st.cells, st.mode, { goal: st.goal });

// ---- a round ---------------------------------------------------------------
export function newRound(mode, stage, seed) {
  const r = rng(seed);
  const kind = kindOf(mode);
  let vals;
  if (kind === 'times') vals = isCounting(mode, stage) ? countBoard(r, tableOf(mode)) : pairBoard(r, tableOf(mode));
  else vals = sumBoard(r, kind, levelOf(mode));
  const st = {
    ver: VER,
    mode,
    stage,
    seed,
    draws: 0,
    cells: vals.map((v) => cell(v)),
    shuffles: shufflesFor(mode),
    score: 0,
    target: targetFor(mode, stage),
    matches: 0,
    finished: false,
    goal: null,
  };
  if (kind === 'times') pickAim(st);
  return st;
}
function roundRng(st) {
  st.draws = (st.draws || 0) + 1;
  return rng((st.seed * 7919 + st.draws * 104729) >>> 0);
}
export const leftCount = (st) => st.cells.reduce((t, c) => t + (c.gone ? 0 : 1), 0);

// Clear a chain. Its spots stay empty, so nothing else moves.
export function play(st, chain) {
  const res = checkChain(st.cells, chain, st.mode, st.goal);
  if (!res.ok) return res;
  const ids = chain.map((i) => st.cells[i].id);
  for (const i of chain) st.cells[i].gone = true;
  const times = kindOf(st.mode) === 'times';
  const pts = pointsFor(chain.length, st.mode, times && st.goal.count);
  if (times) pickAim(st);
  st.matches++;
  st.score += pts;
  // the stage is won the moment the goal is reached
  const win = st.score >= st.target;
  if (win) st.finished = true;
  return { ok: true, ids, points: pts, matchPoints: pts, win, fact: res.fact, long: !times && chain.length >= LONG_CHAIN };
}

// Close every gap and mix the numbers that are left. In times play, the
// numbers that still make whole facts are laid out touching again.
export function shuffle(st) {
  const p = st.cells.filter((c) => !c.gone);
  if (st.shuffles <= 0 || p.length < 2) return false;
  st.shuffles--;
  const r = roundRng(st);
  if (kindOf(st.mode) === 'times') {
    const n = tableOf(st.mode);
    let vals;
    if (isCounting(st.mode, st.stage)) vals = mixUp(r, p.map((c) => c.v));
    else {
      const { pairs, extra } = rePair(r, p.map((c) => c.v), n);
      vals = layPairs(r, pairs, extra, SIZE);
    }
    // keep each cell (and its id) and give it its new spot
    const pool = new Map();
    for (const c of p) {
      if (!pool.has(c.v)) pool.set(c.v, []);
      pool.get(c.v).push(c);
    }
    st.cells = vals.map((v) => pool.get(v).pop());
    pickAim(st);
    return true;
  }
  st.cells = mixUp(r, p);
  return true;
}

export const reached = (st) => st.score >= st.target;
// A stage is won the moment the points goal is reached.
export const won = (st) => reached(st);
export const stuck = (st) => (kindOf(st.mode) === 'times' ? !(st.goal && st.goal.aim) : !hasChain(st.cells, st.mode));
// "8 more tens to win": a ten is worth about 12 points (Mix about 18), a fact 15
const PER = { times: FACT_POINTS, mix: 18 };
export const movesLeft = (st) => {
  const per = isCounting(st.mode, st.stage) ? COUNT_POINTS * 4 : PER[kindOf(st.mode)] || 12;
  return Math.max(0, Math.ceil((st.target - st.score) / per));
};
