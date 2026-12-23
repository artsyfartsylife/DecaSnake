// Deca Snake: screens, drags and animation. Game rules live in game.js.
import * as G from './game.js';
import { Sound } from './audio.js';
import { trackFor } from './music.js';

const $ = (id) => document.getElementById(id);
const KEY = 'decasnake:v1';
const LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const KIND_NAMES = { add: 'Add', sub: 'Subtract', mix: 'Mix', times: 'Times' };
const TAGS = {
  add: 'Drag through touching numbers that make 10',
  sub: 'Start at 10 and take numbers away until you hit 0',
  mix: 'Some tens need a red number, some don’t',
  times: 'Reach the big number: count by 3s, then find a times fact',
};
const SUBS = {
  'add-easy': 'Lots of small numbers, so tens are easy to find.',
  'add-medium': 'A few more big numbers to work around.',
  'add-hard': 'Big numbers come up as often as small ones.',
  'sub-easy': 'Start at 10. Take away small numbers to reach 0.',
  'sub-medium': 'Start at 10. Bigger numbers to take away.',
  'sub-hard': 'Start at 100. Take away tens like 40 and 30.',
  'mix-easy': 'Plus and minus together. Longer chains score way more.',
  'mix-medium': 'Plus and minus, a bit more to think about. Go long!',
  'mix-hard': 'Plus and minus with bigger jumps. Go long!',
};
const nameOf = (m) => {
  const k = G.kindOf(m);
  return k === 'times' ? '×' + G.tableOf(m) : LEVEL_NAMES[G.levelOf(m)];
};
const fullName = (m) => KIND_NAMES[G.kindOf(m)] + ' · ' + nameOf(m);
const subOf = (m) => {
  if (G.kindOf(m) !== 'times') return SUBS[m];
  const n = G.tableOf(m);
  return `Count by ${n}s to the big number, then find ${n} × 1 up to ${n} × 12.`;
};
const fmt = (v) => (v < 0 ? '−' + -v : String(v));
// how a board number looks: in Subtract every number takes away
const show = (v, m = mode) => (G.isCountdown(m) ? '−' + v : fmt(v));
const isNeg = (v, m = mode) => v < 0 || G.isCountdown(m);
const CHEERS = [
  ['🐍', 'Long snake!'], ['🔥', 'Hot streak!'], ['🧮', 'Math whiz!'], ['🎯', 'Right on 10!'],
  ['🚀', 'Big chain!'], ['✨', 'Beautiful!'], ['💥', 'Boom!'], ['🙌', 'Nice one!'],
];
const TIMES_CHEERS = [
  ['🧮', 'Math whiz!'], ['⭐', 'Superstar!'], ['🚀', 'On fire!'], ['🎉', 'Way to go!'], ['🐍', 'Snake master!'],
];
const PRAISE = [
  'Nicely done.', 'You made that look easy.', 'Great adding.', 'Sharp eyes.', 'That was fun to watch.',
  'Right on target.', 'Another one down.', 'Lovely work.', 'Keep it rolling.', 'Super smart.',
];

// ---------- saved data ----------
function load() {
  let s = null;
  try {
    s = JSON.parse(localStorage.getItem(KEY));
  } catch (e) {}
  s = s || {};
  s.music = s.music !== false;
  s.sound = s.sound !== false;
  s.prog = s.prog || {};
  s.rounds = s.rounds || {};
  s.seen = s.seen || {};
  s.card = s.card || {};
  if (!G.KINDS.includes(s.tab)) s.tab = 'add';
  let maxId = 1;
  for (const m of G.ALL_MODES) {
    s.prog[m] = s.prog[m] || { stage: 1, done: 0 };
    const r = s.rounds[m];
    if (r && r.ver === G.VER && Array.isArray(r.cells)) for (const c of r.cells) maxId = Math.max(maxId, c.id + 1);
    else s.rounds[m] = null;
  }
  G.setIdBase(maxId);
  return s;
}
const save = load();
let saveTimer = 0;
function store(now) {
  clearTimeout(saveTimer);
  const put = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
    } catch (e) {}
  };
  if (now) put();
  else saveTimer = setTimeout(put, 150);
}

// ---------- sound ----------
const sound = new Sound({ base: 'sounds/' });
sound.musicOn = save.music;
sound.soundOn = save.sound;
const unlockAudio = () => sound.unlock();
document.addEventListener('pointerdown', unlockAudio, true);
document.addEventListener('touchend', unlockAudio, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sound.pause();
    store(true);
  }
});

// ---------- home ----------
function cardArt(m) {
  const k = G.kindOf(m);
  const r = G.rng(m.length * 31 + m.charCodeAt(m.length - 1));
  return Array.from({ length: 30 }, (_, i) => {
    let v;
    if (k === 'times') {
      const n = G.tableOf(m);
      v = i % 2 === 0 ? n : 1 + Math.floor(r() * 12);
    } else {
      v = 1 + Math.floor(r() * 9);
      if (k === 'mix' && i % 4 === 1) v = -(1 + Math.floor(r() * 4));
      if (m === 'sub-hard') v = (1 + Math.floor(r() * 7)) * 10;
    }
    return '<span>' + show(v, m) + '</span>';
  }).join('');
}
function buildHome() {
  const tab = save.tab;
  for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.kind === tab);
  $('homeTag').textContent = TAGS[tab];
  const cards = $('cards');
  cards.innerHTML = '';
  cards.className = 'cards k-' + tab;
  G.MODES[tab].forEach((m, k) => {
    const p = save.prog[m];
    const r = save.rounds[m];
    const el = document.createElement('div');
    const lv = tab === 'times' ? 'times' : G.levelOf(m);
    el.className = 'dcard lv-' + lv;
    const inRound = r && r.stage === p.stage && r.score > 0;
    let info;
    if (inRound) info = `<div class="prog"><i style="width:${Math.min(100, (r.score / r.target) * 100)}%"></i></div><p class="won">${r.score} of ${r.target} points</p>`;
    else info = `<p class="won">${p.done ? p.done + ' stage' + (p.done === 1 ? '' : 's') + ' won' : 'Points goal: ' + G.targetFor(m, p.stage)}</p>`;
    const hue = tab === 'times' ? Math.round(150 + k * 21) % 360 : 0;
    const artStyle = tab === 'times' ? ` style="background:linear-gradient(150deg,hsl(${hue} 78% 64%),hsl(${(hue + 18) % 360} 66% 46%))"` : '';
    el.innerHTML = `
      <div class="art"${artStyle}><div class="nums">${cardArt(m)}</div><h3>${nameOf(m)}</h3></div>
      <div class="body">
        <p class="sub">${subOf(m)}</p>
        <div style="width:100%;display:flex;flex-direction:column;align-items:center">
          <p class="stage">Stage ${p.stage}</p>${info}
        </div>
        <button class="go">${inRound ? 'Continue' : 'Play'}</button>
      </div>`;
    el.querySelector('.go').addEventListener('click', () => startGame(m));
    cards.appendChild(el);
  });
  $('dots').innerHTML = G.MODES[tab].map(() => '<i></i>').join('');
  updateDots();
}
function cardIndex() {
  const cards = $('cards');
  const w = cards.firstElementChild ? cards.firstElementChild.offsetWidth + 16 : 1;
  return Math.max(0, Math.min(cards.children.length - 1, Math.round(cards.scrollLeft / w)));
}
function updateDots() {
  const k = cardIndex();
  [...$('dots').children].forEach((x, i) => x.classList.toggle('on', i === k));
}
let dotT = 0;
$('cards').addEventListener('scroll', () => {
  updateDots();
  clearTimeout(dotT);
  dotT = setTimeout(() => {
    save.card[save.tab] = cardIndex();
    store();
  }, 200);
}, { passive: true });
function landOn(k) {
  window.requestAnimationFrame(() => {
    const cards = $('cards');
    if (!cards.firstElementChild) return;
    cards.scrollLeft = k * (cards.firstElementChild.offsetWidth + 16);
    updateDots();
  });
}
for (const b of $('tabs').children) {
  b.addEventListener('click', () => {
    if (save.tab === b.dataset.kind) return;
    save.tab = b.dataset.kind;
    store();
    sound.tap();
    buildHome();
    landOn(save.card[save.tab] || 0);
  });
}
function showHome() {
  flush();
  $('game').classList.add('hidden');
  $('home').classList.remove('hidden');
  save.tab = G.kindOf(mode);
  save.card[save.tab] = G.MODES[save.tab].indexOf(mode);
  buildHome();
  landOn(save.card[save.tab]);
}

// ---------- game state ----------
let mode = 'add-easy';
let st = null;
let hint = []; // hinted ids
let streak = 0;
let lastMatch = 0;
let pendingSync = 0;
let bubbleTimer = 0;
let armed = 0;
let winTimer = 0;
let winOpen = false;
const els = new Map(); // id -> element
let C = 50; // cell size in px
const isTimes = () => G.kindOf(mode) === 'times';
const isCounting = () => !!st && G.isCounting(mode, st.stage);
const aimNow = () => (st && st.goal ? st.goal.aim : 0);

const board = $('board');
const wrap = $('boardWrap');

function startGame(m, fresh) {
  mode = m;
  const p = save.prog[m];
  const r = save.rounds[m];
  const seed = (Math.random() * 4294967295) >>> 0;
  if (!fresh && r && r.stage === p.stage && !G.won(r) && r.ver === G.VER) st = r;
  else {
    st = G.newRound(m, p.stage, seed);
    save.rounds[m] = st;
  }
  $('game').classList.toggle('times', isTimes());
  $('game').classList.toggle('counting', isCounting());
  $('game').classList.toggle('count', G.isCountdown(m));
  clearTimeout($('sumChip')._h);
  $('sumChip')._h = 0;
  clearTimeout($('bigNum')._h);
  idleMath();
  $('home').classList.add('hidden');
  $('game').classList.remove('hidden');
  sound.setTrack(trackFor(st.stage + G.ALL_MODES.indexOf(m)));
  clearBoard();
  layout();
  sync({ fall: st.cells.map((c) => c.id) });
  hud();
  store();
  // the new Times rules get their own first look, even after the old ones
  const seenKey = G.kindOf(m) === 'times' ? 'times2' : G.kindOf(m);
  if (!save.seen[seenKey]) openHow();
  else if (isTimes() && !isCounting() && !save.seen.timesPairs) {
    // first time past counting: say what changed
    save.seen.timesPairs = true;
    store();
    setTimeout(() => {
      showBubble('New! Now find two numbers that multiply to make the big number.', 'hintBtn');
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(hideBubble, 5000);
    }, 900);
  }
  setTimeout(afterMove, 700);
}

function clearBoard() {
  clearTimeout(pendingSync);
  pendingSync = 0;
  board.innerHTML = '';
  els.clear();
  hint = [];
  streak = 0;
  chainLine = null;
  runTip = null;
  endChain(true);
  hideBubble();
  setStuckUI(false);
}

const posOf = (i) => ({ x: (i % G.COLS) * C, y: Math.floor(i / G.COLS) * C });
function center(i) {
  const p = posOf(i);
  return { x: p.x + C / 2, y: p.y + C / 2 };
}

function layout() {
  const w = wrap.clientWidth - 6;
  const h = wrap.clientHeight - 24;
  C = Math.max(30, Math.min(66, Math.floor(w / G.COLS), Math.floor(h / G.ROWS)));
  board.style.setProperty('--c', C + 'px');
  document.documentElement.style.setProperty('--c', C + 'px');
  board.style.height = G.ROWS * C + 'px';
}

function makeEl(c) {
  const el = document.createElement('div');
  el.className = 'cell';
  el.dataset.id = c.id;
  el.innerHTML = '<span class="n"></span>';
  board.appendChild(el);
  els.set(c.id, el);
  return el;
}

// Bring the screen in line with the state. New cells listed in opts.fall
// drop in from above.
function sync(opts = {}) {
  clearTimeout(pendingSync);
  pendingSync = 0;
  const alive = new Set();
  const fall = new Set(opts.fall || []);
  const falling = [];
  st.cells.forEach((c, i) => {
    if (c.gone) return;
    alive.add(c.id);
    let el = els.get(c.id);
    const { x, y } = posOf(i);
    if (!el) {
      el = makeEl(c);
      if (fall.has(c.id)) {
        el.style.transition = 'none';
        el.style.opacity = '0';
        el.style.transform = `translate(${x}px, ${-C * 2}px)`;
        falling.push([el, x, y]);
      } else el.style.transform = `translate(${x}px, ${y}px)`;
    } else el.style.transform = `translate(${x}px, ${y}px)`;
    const t = show(c.v);
    const tbl = isTimes() && isCounting() ? (c.v === G.tableOf(mode) ? ' tbl' : ' dim') : '';
    el.className = 'cell' + (isNeg(c.v) ? ' neg' : '') + (t.length >= 3 ? ' w3' : t.length === 2 ? ' w2' : '') + tbl + (hint.includes(c.id) ? ' hint' : '');
    const n = el.firstChild;
    if (n.textContent !== t) n.textContent = t;
  });
  for (const [id, el] of els) {
    if (!alive.has(id)) {
      els.delete(id);
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 320);
    }
  }
  if (falling.length) {
    board.offsetWidth; // start the drop from the top position
    const per = Math.min(14, 600 / falling.length);
    falling.forEach(([el, x, y], k) => {
      el.style.transition = `transform .5s cubic-bezier(.25,.9,.3,1.12) ${k * per}ms, opacity .25s ${k * per}ms`;
      el.style.opacity = '1';
      el.style.transform = `translate(${x}px, ${y}px)`;
      setTimeout(() => (el.style.transition = ''), 560 + k * per);
    });
  }
}
function flush() {
  if (pendingSync) sync();
}

// ---------- heads-up ----------
function hud() {
  const pct = Math.min(1, st.score / st.target);
  $('fill').style.width = pct * 100 + '%';
  $('scoreText').textContent = `${st.score} / ${st.target}`;
  const left = G.movesLeft(st);
  const one = isTimes() ? 'fact' : G.isCountdown(mode) ? 'chain' : 'ten';
  const close = left <= 4 || pct >= 0.8;
  const ready = G.reached(st);
  $('goal').classList.toggle('close', close && !ready);
  $('goalText').textContent = ready
    ? 'Goal reached!'
    : left === 1
      ? `Just 1 more ${one} to win!`
      : close
        ? `Only ${left} more ${one}s to win!`
        : `${left} more ${one}s to win`;
  $('diffName').textContent = fullName(st.mode);
  $('stageName').textContent = 'Stage ' + st.stage;
  $('shuffleBadge').textContent = st.shuffles;
  $('shuffleBtn').classList.toggle('empty', st.shuffles <= 0);
}

function toast(text) {
  const t = $('toast');
  t.classList.add('hidden');
  t.textContent = text;
  t.offsetWidth;
  t.classList.remove('hidden');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.add('hidden'), 2600);
}

function showBubble(text, over) {
  const b = $('bubble');
  b.textContent = text;
  const bar = b.parentElement.getBoundingClientRect();
  const btn = $(over).getBoundingClientRect();
  b.classList.remove('hidden');
  const bw = b.offsetWidth;
  const left = btn.left + btn.width / 2 - bar.left;
  const half = bw / 2;
  const cx = Math.max(half + 8, Math.min(bar.width - half - 8, left));
  b.style.left = cx + 'px';
  b.style.setProperty('--arrow', `${half + (left - cx)}px`);
}
function hideBubble() {
  clearTimeout(bubbleTimer);
  $('bubble').classList.add('hidden');
}
function setStuckUI(on) {
  $('shuffleBtn').classList.toggle('pulse', !!(on && st && st.shuffles > 0));
}

// After every move: won? stuck?
function afterMove() {
  if (!st || winOpen) return;
  if (G.won(st)) {
    clearTimeout(winTimer);
    winTimer = setTimeout(winStage, 250);
    return;
  }
  hideBubble();
  if (!G.stuck(st)) {
    setStuckUI(false);
    return;
  }
  const what = isTimes() ? 'facts' : 'tens';
  if (st.shuffles > 0) {
    setStuckUI(true);
    const text = `No more ${what}. Shuffle to close the gaps and mix the numbers.`;
    bubbleTimer = setTimeout(() => showBubble(text, 'shuffleBtn'), 1200);
    return;
  }
  setStuckUI(false);
  setTimeout(() => {
    $('stuckLine').textContent = `You got ${st.score} of ${st.target} points this time.`;
    $('stuckCard').classList.remove('hidden');
  }, 700);
}


// ---------- drag a chain ----------
let chain = null; // { idx: [board spots], pid, x, y }
let chainLine = null;
let runTip = null;
// The board spot under a point. For a new number only the middle of a cell
// counts, so cutting a corner doesn't grab a neighbour. Any part of a cell
// already in the chain counts, so sliding back is easy.
function spotAt(x, y) {
  const b = board.getBoundingClientRect();
  const lx = x - b.left - 2;
  const ly = y - b.top;
  const col = Math.floor(lx / C);
  const row = Math.floor(ly / C);
  if (col < 0 || col >= G.COLS || row < 0 || row >= G.ROWS) return { i: -1 };
  const i = row * G.COLS + col;
  if (i >= st.cells.length || st.cells[i].gone) return { i: -1 };
  const d = Math.hypot(lx - (col + 0.5) * C, ly - (row + 0.5) * C) / C;
  return { i, d };
}
function chainDown(e, el) {
  if (!st || winOpen) return;
  flush();
  hideBubble();
  disarm();
  clearHint();
  const i = st.cells.findIndex((c) => c.id === +el.dataset.id);
  if (i < 0 || st.cells[i].gone) return;
  e.preventDefault();
  chain = { idx: [i], pid: e.pointerId, x: e.clientX, y: e.clientY };
  try {
    wrap.setPointerCapture(e.pointerId);
  } catch (err) {}
  sound.tap();
  drawChain();
}
function chainMove(e) {
  if (!chain || e.pointerId !== chain.pid) return;
  e.preventDefault();
  // a quick swipe can jump past cells between two moves, so walk the line
  // between them in small steps and pick up every cell on the way
  const x0 = chain.x, y0 = chain.y;
  const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - x0, e.clientY - y0) / (C * 0.2)));
  for (let k = 1; k <= steps; k++) stepTo(x0 + ((e.clientX - x0) * k) / steps, y0 + ((e.clientY - y0) * k) / steps);
  chain.x = e.clientX;
  chain.y = e.clientY;
}
function stepTo(x, y) {
  const { i, d } = spotAt(x, y);
  if (i < 0) return;
  const path = chain.idx;
  const last = path[path.length - 1];
  if (i === last) return;
  // back up: sliding onto any number already in the chain drops every
  // number after it
  const at = path.indexOf(i);
  if (at >= 0) {
    if (d <= 0.56) {
      path.length = at + 1;
      sound.tap();
      drawChain();
    }
    return;
  }
  if (d > 0.47 || !G.linked(st.cells, last, i)) return;
  const before = chainState(path);
  path.push(i);
  const now = chainState(path);
  if (now.state === 'over' && before.state !== 'over' && G.kindOf(mode) !== 'mix') sound.miss();
  else if (now.state === 'over' && isTimes()) sound.miss();
  else sound.tap();
  drawChain();
}
// What the chain adds up to so far, and how to show it.
function chainState(path) {
  const vals = path.map((i) => st.cells[i].v);
  if (isTimes()) {
    const n = G.tableOf(mode);
    const aim = aimNow();
    if (isCounting()) {
      // count up by the table's number: 3 + 3 + 3 = 9
      if (vals.some((v) => v !== n)) return { state: 'over', text: `Only ${n}s count. Slide back`, tip: '✗', rows: 0 };
      const sum = vals.length * n;
      let text = vals.join(' + ');
      if (vals.length > 1) text += ' = ' + sum;
      const state = sum > aim ? 'over' : sum === aim ? 'ten' : '';
      if (state === 'ten') text += `, so ${vals.length} × ${n} = ${sum}`;
      return { state, text, sum, tip: String(sum), rows: vals.length };
    }
    if (vals.length === 1) {
      const a = vals[0];
      const ok = a > 0 && aim % a === 0 && aim / a <= 12;
      return { state: '', text: ok ? `${a} × ? = ${aim}` : `${a} × ? … try another`, tip: '' };
    }
    if (vals.length === 2) {
      const [a, b] = vals;
      const p = a * b;
      if (p === aim) return { state: 'ten', text: `${a} × ${b} = ${p}`, tip: '✓', pair: [a, b] };
      return { state: 'over', text: `${a} × ${b} = ${p}, not ${aim}`, tip: '✗', pair: [a, b] };
    }
    return { state: 'over', text: 'Just 2 numbers. Slide back', tip: '✗' };
  }
  const sum = vals.reduce((t, v) => t + v, 0);
  if (G.isCountdown(mode)) {
    // count down from the start number
    const aim = G.aimOf(mode);
    const left = aim - sum;
    let text = String(aim);
    for (const v of vals) text += ' − ' + v;
    text += ' = ' + fmt(left);
    const state = left < 0 ? 'over' : left === 0 ? 'ten' : '';
    return { state, text, sum, left, tip: fmt(left) };
  }
  let text = fmt(vals[0]);
  for (const v of vals.slice(1)) text += v < 0 ? ' − ' + -v : ' + ' + v;
  if (vals.length > 1) text += ' = ' + fmt(sum);
  const state = sum > 10 ? 'over' : sum === 10 && vals.length > 1 ? 'ten' : '';
  return { state, text, sum, tip: fmt(sum) };
}
function drawChain() {
  for (const el of board.querySelectorAll('.cell.link')) el.classList.remove('link', 'over', 'ten');
  for (const el of board.querySelectorAll('.gapLink')) el.remove();
  if (!chain) {
    if (chainLine) chainLine.remove();
    if (runTip) runTip.remove();
    chainLine = null;
    runTip = null;
    idleMath();
    return;
  }
  const cs = chainState(chain.idx);
  for (const i of chain.idx) {
    const el = els.get(st.cells[i].id);
    if (!el) continue;
    el.classList.add('link');
    if (cs.state) el.classList.add(cs.state);
  }
  // empty spots the chain jumps over light up too (they count as 0)
  for (let k = 1; k < chain.idx.length; k++) {
    for (const j of G.gapOf(st.cells, chain.idx[k - 1], chain.idx[k])) {
      const g = document.createElement('div');
      const p = posOf(j);
      g.className = 'gapLink ' + (cs.state || '');
      g.style.left = p.x + 'px';
      g.style.top = p.y + 'px';
      board.appendChild(g);
    }
  }
  if (!chainLine) {
    chainLine = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chainLine.innerHTML = '<polyline/>';
    board.appendChild(chainLine);
  }
  chainLine.setAttribute('class', 'chainLine ' + cs.state);
  chainLine.style.height = board.style.height;
  chainLine.firstChild.setAttribute('points', chain.idx.map((i) => { const c = center(i); return c.x + ',' + c.y; }).join(' '));
  // the running total floats just above the finger
  if (!runTip) {
    runTip = document.createElement('div');
    board.appendChild(runTip);
  }
  const last = center(chain.idx[chain.idx.length - 1]);
  const above = last.y - C * 1.05 > 0;
  runTip.className = 'runTip ' + cs.state + (cs.tip ? '' : ' hidden') + (above ? '' : ' below');
  runTip.textContent = cs.tip;
  runTip.style.left = last.x + 'px';
  runTip.style.top = (above ? last.y - C * 1.05 : last.y + C * 1.05) + 'px';
  const chip = $('sumChip');
  clearTimeout(chip._h);
  chip.textContent = cs.text;
  chip.className = 'sumChip ' + cs.state;
  if (G.isCountdown(mode)) setBig(cs.left, cs.state);
  if (isTimes()) {
    setBig(aimNow(), cs.state === 'ten' ? 'ten' : '');
    drawArray(cs);
  }
}
// The line above the board: the big count-down number in Subtract, and the
// math problem as she drags.
function setBig(n, state) {
  const b = $('bigNum');
  b.textContent = typeof n === 'number' ? fmt(n) : n;
  b.className = 'bigNum ' + (state || '');
}
function idleMath() {
  const chip = $('sumChip');
  if (chip._h) return; // a finished problem is still showing
  if (!st) return;
  if (G.isCountdown(mode)) {
    setBig(G.aimOf(mode), '');
    chip.textContent = 'Take away to reach 0';
  } else if (isTimes()) {
    const n = G.tableOf(mode);
    const aim = aimNow();
    setBig(aim || '?', '');
    drawArray(null);
    if (!aim) chip.textContent = 'Tap Shuffle for more';
    else chip.textContent = isCounting() ? `Count by ${n}s to ${aim}` : `Find two numbers: ? × ? = ${aim}`;
  }
  else chip.textContent = 'Drag numbers that make 10';
  chip.className = 'sumChip idle';
}
// Rows of dots beside the big number show what the times fact means.
// Counting: one row of n dots for each n dragged, with the rows still to go
// shown faint. Two numbers a and b: a rows of b dots.
function drawArray(cs, aim = aimNow()) {
  const box = $('array');
  if (!isTimes()) {
    box.innerHTML = '';
    return;
  }
  const n = G.tableOf(mode);
  let rows = 0, cols = 0, filled = 0, state = cs ? cs.state : '';
  if (isCounting()) {
    if (!aim) return (box.innerHTML = '');
    cols = n;
    filled = cs && cs.rows ? cs.rows : 0;
    rows = Math.max(aim / n, filled);
  } else if (cs && cs.pair) {
    // fewer rows than columns, so a big fact like 12 × 6 still fits as dots
    rows = Math.min(...cs.pair);
    cols = Math.max(...cs.pair);
    filled = rows;
  } else {
    box.innerHTML = '';
    return;
  }
  const size = Math.max(3, Math.min(12, Math.floor((64 - 2 * (rows - 1)) / rows), Math.floor((150 - 2 * (cols - 1)) / cols)));
  box.style.setProperty('--d', size + 'px');
  box.style.gridTemplateColumns = `repeat(${cols}, var(--d))`;
  box.className = 'array ' + (state || '');
  let html = '';
  for (let r = 0; r < rows; r++) {
    const on = r < filled ? (r >= aim / n && isCounting() ? ' on extra' : ' on') : '';
    for (let c = 0; c < cols; c++) html += `<i class="${on.trim()}"></i>`;
  }
  box.innerHTML = html;
}
// keep the finished problem up for a moment
function holdMath(text, ms = 1100) {
  const chip = $('sumChip');
  chip.textContent = text;
  chip.className = 'sumChip ten done';
  clearTimeout(chip._h);
  chip._h = setTimeout(() => {
    chip._h = 0;
    if (!chain) idleMath();
  }, ms);
}
function zeroBoom(shown = 0) {
  const b = $('bigNum');
  setBig(shown, 'ten zero');
  const r = b.getBoundingClientRect();
  const colors = ['#1fa37a', '#5ccf9a', '#f3a712', '#2f7fe0', '#ea5f2e', '#7b55d4'];
  for (let k = 0; k < 22; k++) {
    const d = document.createElement('i');
    d.className = 'spark big';
    d.style.left = r.left + r.width / 2 + 'px';
    d.style.top = r.top + r.height / 2 + 'px';
    d.style.background = colors[k % colors.length];
    document.body.appendChild(d);
    const a = (Math.PI * 2 * k) / 22 + Math.random() * 0.3;
    const dist = 60 + Math.random() * 70;
    const an = d.animate(
      [{ transform: 'translate(-50%,-50%) scale(1.2)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist}px)) scale(.2)`, opacity: 0 }],
      { duration: 700, easing: 'cubic-bezier(.2,.7,.3,1)' }
    );
    an.onfinish = () => d.remove();
  }
  clearTimeout(b._h);
  b._h = setTimeout(() => {
    if (!chain && st && G.isCountdown(mode)) setBig(G.aimOf(mode), '');
    if (!chain && st && isTimes()) idleMath();
  }, 1200);
}
// Times: the big number bursts green with its dots full, then the next one comes up.
function aimBoom(p, done) {
  zeroBoom(p);
  drawArray({ ...done, state: 'ten' }, p);
}
function endChain(quiet) {
  if (!chain) return;
  if (!quiet) {
    for (const i of chain.idx) {
      const el = els.get(st.cells[i].id);
      if (!el) continue;
      el.classList.add('bad', 'shake');
      setTimeout(() => el.classList.remove('bad', 'shake'), 480);
    }
    streak = 0;
  }
  chain = null;
  drawChain();
}
function chainUp() {
  const path = chain.idx.slice();
  const res = G.checkChain(st.cells, path, mode, st.goal);
  if (!res.ok) {
    if (path.length < 2) return endChain(true);
    const n = G.tableOf(mode);
    const kind = G.kindOf(mode);
    if (kind === 'times' && res.reason === 'under') {
      toast(`That's ${res.sum}. Keep counting by ${n}s to ${aimNow()}.`);
      return endChain(false);
    }
    if (kind === 'times' && res.reason === 'over') {
      toast(`That's ${res.sum}, past ${aimNow()}. Slide back to drop a ${n}.`);
      return endChain(false);
    }
    if (G.isCountdown(mode)) {
      const left = G.aimOf(mode) - res.sum;
      if (res.reason === 'under') toast(`${left} left. Keep taking away until you hit 0.`);
      else toast(`That goes past 0, to ${fmt(left)}. Slide back to drop a number.`);
      return endChain(false);
    }
    if (res.reason === 'under') toast(`That's ${fmt(res.sum)}. Keep going until it makes 10.`);
    else if (res.reason === 'over')
      toast(kind === 'add' ? `That's ${res.sum}, over 10. Slide back to drop numbers.` : `That's ${res.sum}. Grab a red number to take away, or slide back.`);
    else if (res.reason === 'notTable') toast(`Only ${n}s count here. Slide back to drop the other number.`);
    else if (res.reason === 'long') toast(`Just 2 numbers that multiply to make ${aimNow()}.`);
    else if (res.reason === 'notFact') {
      const [a, b] = path.map((i) => st.cells[i].v);
      toast(`${a} × ${b} = ${res.p}, not ${aimNow()}. Try another pair!`);
    }
    return endChain(false);
  }
  chain = null;
  drawChain();
  clearPath(path);
}
function clearPath(path) {
  const centers = path.map((i) => center(i));
  const end = centers[centers.length - 1];
  const done = chainState(path);
  const res = G.play(st, path);
  const now = performance.now();
  streak = now - lastMatch < 3500 ? streak + 1 : 0;
  lastMatch = now;
  // light up, then burst
  res.ids.forEach((id, k) => {
    const el = els.get(id);
    if (!el) return;
    el.classList.add('ten', 'link');
    setTimeout(() => {
      el.classList.add('boom');
      burst(centers[k]);
    }, 60 * k + 120);
  });
  floatPts('+' + res.matchPoints, end.x, end.y - C * 0.4);
  holdMath(done.text);
  if (G.isCountdown(mode)) zeroBoom();
  if (isTimes()) aimBoom(res.fact.p, done);
  if (res.win) {
    // the goal is reached: celebrate straight away
  } else if (res.long || (isTimes() && streak > 0 && streak % 4 === 0)) {
    const list = isTimes() ? TIMES_CHEERS : CHEERS;
    const [ic, tx] = list[Math.floor(Math.random() * list.length)];
    cheer(ic, tx);
  }
  sound.match(streak, res.long);
  const wait = 60 * path.length + 420;
  pendingSync = setTimeout(() => {
    pendingSync = 0;
    sync();
  }, wait);
  hud();
  store();
  setTimeout(afterMove, res.win ? 60 * path.length + 300 : wait + 50);
}
function burst(c) {
  const colors = ['#2f7fe0', '#5ccf9a', '#f3a712', '#7b55d4', '#ea5f2e'];
  for (let k = 0; k < 7; k++) {
    const d = document.createElement('i');
    d.className = 'spark';
    d.style.left = c.x + 'px';
    d.style.top = c.y + 'px';
    d.style.background = colors[k % colors.length];
    board.appendChild(d);
    const a = (Math.PI * 2 * k) / 7 + Math.random() * 0.6;
    const r = C * (0.6 + Math.random() * 0.5);
    const an = d.animate(
      [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r}px)) scale(.3)`, opacity: 0 }],
      { duration: 480, easing: 'cubic-bezier(.2,.7,.3,1)' }
    );
    an.onfinish = () => d.remove();
  }
}
function floatPts(text, x, y) {
  const p = document.createElement('div');
  p.className = 'pts';
  p.textContent = text;
  p.style.left = x + 'px';
  p.style.top = y + 'px';
  board.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}
function cheer(icon, text) {
  const c = $('cheer');
  c.querySelector('.ci').textContent = icon;
  c.querySelector('.ct').textContent = text;
  c.classList.add('hidden');
  c.offsetWidth;
  c.classList.remove('hidden');
  clearTimeout(c._h);
  c._h = setTimeout(() => c.classList.add('hidden'), 1350);
}

wrap.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.cell');
  if (el) chainDown(e, el);
});
wrap.addEventListener('pointermove', chainMove, { passive: false });
wrap.addEventListener('pointerup', (e) => {
  if (chain && e.pointerId === chain.pid) chainUp();
});
wrap.addEventListener('pointercancel', () => {
  if (chain) endChain(true);
});
wrap.addEventListener('touchmove', (e) => {
  if (chain) e.preventDefault();
}, { passive: false });

function clearHint() {
  for (const id of hint) {
    const el = els.get(id);
    if (el) el.classList.remove('hint');
  }
  hint = [];
}
function disarm() {
  if (armed) {
    clearTimeout(armed);
    armed = 0;
    $('shuffleBtn').classList.remove('armed');
  }
}

// ---------- buttons ----------
$('shuffleBtn').addEventListener('click', () => {
  if (!st || winOpen) return;
  flush();
  hideBubble();
  if (st.shuffles <= 0) {
    toast('No shuffles left this stage.');
    return;
  }
  if (!G.stuck(st) && !armed) {
    $('shuffleBtn').classList.add('armed');
    showBubble(`Tap Shuffle again to close the gaps and mix the numbers. ${st.shuffles} left this stage.`, 'shuffleBtn');
    armed = setTimeout(() => {
      armed = 0;
      $('shuffleBtn').classList.remove('armed');
      hideBubble();
    }, 3500);
    return;
  }
  disarm();
  hideBubble();
  clearHint();
  for (const el of els.values()) el.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(.5) rotate(-20deg)', opacity: 0.4 }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-in-out' });
  G.shuffle(st);
  sound.shuffle();
  setTimeout(sync, 160);
  hud();
  store();
  setTimeout(afterMove, 500);
});

$('hintBtn').addEventListener('click', () => {
  if (!st || winOpen) return;
  flush();
  hideBubble();
  disarm();
  clearHint();
  const p = G.hintFor(st);
  if (!p) {
    afterMove();
    clearTimeout(bubbleTimer);
    if (st.shuffles > 0) showBubble(`No ${isTimes() ? 'facts' : 'tens'} left. Shuffle to close the gaps.`, 'shuffleBtn');
    return;
  }
  hint = p.map((k) => st.cells[k].id);
  for (const id of hint) els.get(id).classList.add('hint');
  sound.hint();
});

$('back').addEventListener('click', () => {
  store(true);
  showHome();
});

// ---------- winning a stage ----------
function winStage() {
  if (!st || !G.won(st) || winOpen) return;
  winOpen = true;
  flush();
  hideBubble();
  setStuckUI(false);
  const p = save.prog[st.mode];
  p.done = Math.max(p.done, st.stage);
  p.stage = st.stage + 1;
  save.rounds[st.mode] = null;
  store(true);
  $('winTitle').textContent = 'Congratulations!';
  $('winLine').textContent = `Stage ${st.stage} done. ${PRAISE[Math.floor(Math.random() * PRAISE.length)]} ${st.score} points.`;
  $('winNext').textContent = `Stage ${st.stage + 1} is next…`;
  $('winCard').classList.remove('hidden');
  sound.fanfare();
  confetti();
  fireworks();
  clearTimeout(winTimer);
  winTimer = setTimeout(nextStage, 3200);
}
function nextStage() {
  if (!winOpen) return;
  clearTimeout(winTimer);
  winOpen = false;
  $('winCard').classList.add('hidden');
  startGame(mode, true);
}
$('winCard').addEventListener('click', nextStage);

function confetti() {
  const colors = ['#2f7fe0', '#12948f', '#f3a712', '#ea5f2e', '#7b55d4', '#5ccf9a'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    document.body.appendChild(c);
    const dx = (Math.random() - 0.5) * 160;
    const rot = (Math.random() - 0.5) * 900;
    const a = c.animate(
      [
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px, ${window.innerHeight + 40}px) rotate(${rot}deg)`, opacity: 0.8 },
      ],
      { duration: 1600 + Math.random() * 1200, delay: Math.random() * 300, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' }
    );
    a.onfinish = () => c.remove();
  }
}

// bursts of colour from the middle of the screen
function fireworks() {
  const colors = ['#2f7fe0', '#12948f', '#f3a712', '#ea5f2e', '#7b55d4', '#5ccf9a', '#ff6fa8'];
  const spots = [[50, 38], [24, 26], [76, 28], [30, 62], [70, 60]];
  spots.forEach(([px, py], s) => {
    setTimeout(() => {
      const cx = (px / 100) * window.innerWidth, cy = (py / 100) * window.innerHeight;
      for (let k = 0; k < 26; k++) {
        const d = document.createElement('i');
        d.className = 'spark big';
        d.style.position = 'fixed';
        d.style.left = cx + 'px';
        d.style.top = cy + 'px';
        d.style.background = colors[(k + s) % colors.length];
        document.body.appendChild(d);
        const a = (Math.PI * 2 * k) / 26;
        const dist = 70 + Math.random() * 80;
        const an = d.animate(
          [{ transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist + 30}px)) scale(.2)`, opacity: 0 }],
          { duration: 900, easing: 'cubic-bezier(.15,.7,.3,1)' }
        );
        an.onfinish = () => d.remove();
      }
    }, s * 260);
  });
}

// ---------- out of moves ----------
$('again').addEventListener('click', () => {
  $('stuckCard').classList.add('hidden');
  startGame(mode, true);
});
$('toLevels').addEventListener('click', () => {
  $('stuckCard').classList.add('hidden');
  save.rounds[mode] = null;
  store(true);
  showHome();
});

// ---------- settings and how to ----------
function openMenu() {
  $('musicSw').checked = save.music;
  $('soundSw').checked = save.sound;
  $('menu').classList.remove('hidden');
}
$('homeMenu').addEventListener('click', openMenu);
$('gameMenu').addEventListener('click', openMenu);
$('menuClose').addEventListener('click', () => $('menu').classList.add('hidden'));
$('menu').addEventListener('click', (e) => {
  if (e.target.id === 'menu') $('menu').classList.add('hidden');
});
const applySound = () => {
  save.music = $('musicSw').checked;
  save.sound = $('soundSw').checked;
  sound.set(save.music, save.sound);
  store();
};
$('musicSw').addEventListener('change', applySound);
$('soundSw').addEventListener('change', applySound);
let howKind = 'add';
function openHow() {
  const inGame = !$('game').classList.contains('hidden');
  howKind = inGame ? G.kindOf(mode) : save.tab;
  $('howSum').classList.toggle('hidden', howKind === 'times' || howKind === 'sub');
  $('howCount').classList.toggle('hidden', howKind !== 'sub');
  $('howTimes').classList.toggle('hidden', howKind !== 'times');
  $('howN').textContent = inGame && isTimes() ? G.tableOf(mode) : 3;
  $('howRed').classList.toggle('hidden', howKind !== 'mix');
  $('how').classList.remove('hidden');
}
$('howBtn').addEventListener('click', () => {
  $('menu').classList.add('hidden');
  openHow();
});
const closeHow = () => {
  $('how').classList.add('hidden');
  save.seen[howKind === 'times' ? 'times2' : howKind] = true;
  store();
};
$('howClose').addEventListener('click', closeHow);
$('how').addEventListener('click', (e) => {
  if (e.target.id === 'how') closeHow();
});

// ---------- fit the screen ----------
let fitT = 0;
function refit() {
  if (!st || $('game').classList.contains('hidden')) return;
  for (const el of els.values()) el.style.transition = 'none';
  layout();
  sync();
  if (chain) drawChain();
  window.requestAnimationFrame(() => {
    for (const el of els.values()) el.style.transition = '';
  });
}
const onResize = () => {
  clearTimeout(fitT);
  fitT = setTimeout(refit, 120);
};
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(refit, 300));
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

// ---------- start ----------
buildHome();
landOn(save.card[save.tab] || 0);
if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// test hook
window.__deca = {
  get st() { return st; }, get chain() { return chain; }, get winOpen() { return winOpen; },
  G, startGame, sync, els, clearPath, save, hud, nextStage, stepTo, chainState, idleMath,
  begin(i) { chain = { idx: [i], pid: 1, x: 0, y: 0 }; drawChain(); },
  extend(i) { const s = center(i); const b = board.getBoundingClientRect(); stepTo(b.left + 2 + s.x, b.top + s.y); },
  release() { chainUp(); },
};
