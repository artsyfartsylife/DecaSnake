// Runs main.js in a fake page (jsdom) and plays through the real UI code.
// Needs jsdom: JSDOM_FROM=/path/with/node_modules/x.js node test/ui.smoke.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(process.env.JSDOM_FROM || import.meta.url);
const { JSDOM } = require('jsdom');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[^>]*><\/script>/, '');
const dom = new JSDOM(html, { url: 'https://example.test/DecaSnake/', pretendToBeVisual: true });
const w = dom.window;
Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 374; } });
Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 560; } });
Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { get() { return 300; } });
w.HTMLElement.prototype.animate = function () { return { cancel() {}, set onfinish(f) {} }; };
w.HTMLElement.prototype.scrollTo = function (o) { this.scrollTop = o.top; };
for (const k of ['window', 'document', 'localStorage', 'navigator', 'HTMLElement']) {
  try { globalThis[k] = w[k]; } catch (e) { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
}
globalThis.fetch = () => Promise.reject(new Error('no net'));
const errors = [];
w.addEventListener('error', (e) => errors.push(e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await import('../js/main.js');
const g = w.__deca;
const G = g.G;
const $ = (id) => document.getElementById(id);
const tab = (k) => document.querySelector(`#tabs [data-kind="${k}"]`).click();

// home: four tabs, three cards for add/sub/mix, eleven for times
assert.equal(document.querySelectorAll('#tabs button').length, 4);
assert.equal(document.querySelectorAll('.dcard').length, 3);
tab('times');
assert.equal(document.querySelectorAll('.dcard').length, 11);
assert.equal(document.querySelector('.dcard h3').textContent, '×2');
assert.equal([...document.querySelectorAll('.dcard h3')].pop().textContent, '×12');
assert.equal(document.querySelectorAll('.dcard.locked').length, 0, 'all open');
tab('add');

// add: drag, back up, clear
document.querySelector('.dcard.lv-easy .go').click();
assert.equal($('how').classList.contains('hidden'), false, 'how to play shows first time');
assert.ok($('howRed').classList.contains('hidden'), 'no red numbers note for add');
$('howClose').click();
let st = g.st;
assert.equal(st.mode, 'add-easy');
assert.equal(document.querySelectorAll('.cell').length, G.SIZE);
assert.equal($('sumChip').textContent, 'Drag numbers that make 10');
assert.ok($('sumChip').classList.contains('idle'));
assert.equal($('finishBtn'), null, 'no finish button');
const C = G.COLS;
// set a known top row: 6 3 1 2 ...
for (const [i, v] of [[0, 6], [1, 3], [2, 1], [3, 2], [C, 9], [C + 1, 9], [C + 2, 9]]) st.cells[i].v = v;
g.sync();
g.begin(0);
g.extend(1);
g.extend(2);
g.extend(3);
assert.deepEqual(g.chain.idx, [0, 1, 2, 3]);
assert.ok($('sumChip').textContent.includes('= 12'), $('sumChip').textContent);
assert.ok(document.querySelector('.cell.link.over'), 'over 10 shows');
assert.equal(document.querySelector('.runTip').textContent, '12');
// slide back onto the 3: the 1 and the 2 drop off
g.extend(1);
assert.deepEqual(g.chain.idx, [0, 1]);
assert.equal(document.querySelector('.runTip').textContent, '9');
g.extend(2);
assert.deepEqual(g.chain.idx, [0, 1, 2]);
assert.ok($('sumChip').textContent.endsWith('= 10'));
assert.ok(document.querySelector('.cell.link.ten'));
g.release();
assert.equal(st.score, 15);
assert.ok(st.cells[0].gone && st.cells[1].gone && st.cells[2].gone);
await sleep(1100);
assert.equal(document.querySelectorAll('.cell').length, G.SIZE - 3, 'spots stay empty');
assert.equal($('scoreText').textContent, `15 / ${st.target}`);

// drag straight across an empty spot: it lights up and counts as 0
for (const [i, v] of [[C + 5, 9], [3 * C + 5, 1]]) st.cells[i].v = v;
st.cells[2 * C + 5].gone = true;
g.sync();
g.begin(C + 5);
g.extend(3 * C + 5);
assert.deepEqual(g.chain.idx, [C + 5, 3 * C + 5]);
assert.equal(document.querySelectorAll('.gapLink').length, 1, 'the gap lights up');
assert.ok(document.querySelector('.gapLink.ten'));
assert.ok($('sumChip').textContent.endsWith('= 10'));
g.release();
assert.equal(st.score, 25);
assert.equal(document.querySelectorAll('.gapLink').length, 0);
await sleep(1100);

// hint lights a chain
$('hintBtn').click();
assert.ok(document.querySelectorAll('.cell.hint').length >= 2);

// back home, then subtract: red numbers
$('back').click();
assert.equal($('home').classList.contains('hidden'), false);
assert.ok(document.querySelector('.dcard.lv-easy .go').textContent === 'Continue');
tab('sub');
document.querySelector('.dcard.lv-easy .go').click();
assert.equal($('howCount').classList.contains('hidden'), false, 'count-down note shows');
assert.ok($('howRed').classList.contains('hidden'));
$('howClose').click();
st = g.st;
assert.equal(st.mode, 'sub-easy');
assert.ok($('game').classList.contains('count'));
assert.equal($('bigNum').textContent, '10');
assert.equal($('sumChip').textContent, 'Take away to reach 0');
assert.ok(document.querySelector('.cell').textContent.startsWith('−'), 'subtract tiles show minus');
for (const [i, v] of [[0, 3], [1, 5], [2, 2], [3, 4]]) st.cells[i].v = v;
g.sync();
g.begin(0);
assert.equal($('bigNum').textContent, '7');
g.extend(1);
assert.equal(document.querySelector('.runTip').textContent, '2');
g.extend(2);
assert.equal($('sumChip').textContent, '10 − 3 − 5 − 2 = 0');
assert.equal($('bigNum').textContent, '0');
assert.ok($('bigNum').classList.contains('ten'));
g.extend(3);
assert.ok($('bigNum').classList.contains('over'), 'past zero');
g.extend(2);
g.release();
assert.equal(st.score, 15);
assert.ok($('bigNum').classList.contains('zero'), 'green zero burst');

// subtract hard starts at 100 with tens
$('back').click();
tab('sub');
document.querySelector('.dcard.lv-hard .go').click();
st = g.st;
assert.equal(st.mode, 'sub-hard');
assert.equal($('bigNum').textContent, '100');
assert.ok(st.cells.every((c) => c.v % 10 === 0));

// times x3, stage 1: count up by 3s to the big number
$('back').click();
tab('times');
assert.deepEqual([...document.querySelectorAll('.dcard h3')].slice(0, 5).map((h) => h.textContent), ['×2', '×5', '×10', '×3', '×4']);
document.querySelectorAll('.dcard .go')[3].click();
assert.equal($('howTimes').classList.contains('hidden'), false);
assert.equal($('howN').textContent, '3');
$('howClose').click();
st = g.st;
assert.equal(st.mode, 'times-3');
assert.ok($('game').classList.contains('times') && $('game').classList.contains('counting'));
assert.equal($('bigNum').textContent, String(st.goal.aim), 'big number shows the goal');
assert.equal($('sumChip').textContent, `Count by 3s to ${st.goal.aim}`);
assert.equal($('array').children.length, st.goal.aim, 'faint dots for the goal');
assert.ok(document.querySelector('.cell.tbl') && document.querySelector('.cell.dim'), '3s stand out');
st.goal = { aim: 12, count: true };
for (const [i, v] of [[0, 3], [1, 3], [2, 3], [3, 3], [4, 5]]) st.cells[i].v = v;
g.sync();
g.idleMath();
assert.equal($('bigNum').textContent, '12');
g.begin(0);
assert.equal($('array').querySelectorAll('i.on').length, 3, 'one row of 3 dots');
assert.equal($('array').children.length, 12);
g.extend(1);
assert.equal($('sumChip').textContent, '3 + 3 = 6');
assert.equal(document.querySelector('.runTip').textContent, '6');
g.extend(2);
g.extend(3);
assert.equal($('sumChip').textContent, '3 + 3 + 3 + 3 = 12, so 4 × 3 = 12');
assert.ok($('array').classList.contains('ten'));
assert.equal($('array').querySelectorAll('i.on').length, 12);
g.extend(4);
assert.equal($('sumChip').textContent, 'Only 3s count. Slide back');
g.extend(3);
assert.deepEqual(g.chain.idx, [0, 1, 2, 3]);
g.release();
assert.equal(st.score, 20);
assert.equal($('sumChip').textContent, '3 + 3 + 3 + 3 = 12, so 4 × 3 = 12');
assert.equal($('bigNum').textContent, '12');
assert.ok($('bigNum').classList.contains('zero'), 'big number bursts');
assert.equal($('array').querySelectorAll('i').length, 12, 'the finished dots stay for the old big number');
assert.equal($('array').querySelectorAll('i.on').length, 12);
assert.ok(st.goal.aim > 0 && st.goal.aim % 3 === 0, 'a new big number');
await sleep(1300);
assert.equal($('bigNum').textContent, String(st.goal.aim));

// shuffle needs a second tap while moves remain
const left = st.cells.filter((c) => !c.gone).length;
$('shuffleBtn').click();
assert.equal(st.shuffles, 3);
$('shuffleBtn').click();
assert.equal(st.shuffles, 2);
assert.equal(st.cells.length, left);

// reaching the goal: congratulations, then the next stage on its own
assert.equal(g.winOpen, false);
st.score = st.target - 10;
st.goal = { aim: 6, count: true };
for (const [i, v] of [[0, 3], [1, 3]]) st.cells[i].v = v;
g.sync();
g.begin(0);
g.extend(1);
g.release();
assert.equal(st.score, st.target);
assert.equal($('goalText').textContent, 'Goal reached!');
await sleep(1500);
assert.equal(g.winOpen, true, 'win card opens by itself');
assert.equal($('winTitle').textContent, 'Congratulations!');
assert.ok($('winNext').textContent.startsWith('Stage 2'));
assert.equal(g.save.prog['times-3'].done, 1);
await sleep(3400);
assert.equal(g.winOpen, false, 'moves on by itself');
assert.equal(g.st.stage, 2);

// stage 3: two numbers that multiply to the big number
g.save.prog['times-3'].stage = 3;
g.startGame('times-3', true);
st = g.st;
assert.equal(st.stage, 3);
assert.ok(!$('game').classList.contains('counting'));
assert.equal($('sumChip').textContent, `Find two numbers: ? × ? = ${st.goal.aim}`);
assert.equal(document.querySelector('.cell.dim'), null, 'no faded numbers');
st.goal = { aim: 24, count: false };
for (const [i, v] of [[0, 8], [1, 3], [2, 5]]) st.cells[i].v = v;
g.sync();
g.begin(0);
assert.equal($('sumChip').textContent, '8 × ? = 24');
g.extend(1);
assert.equal($('sumChip').textContent, '8 × 3 = 24');
assert.equal($('array').querySelectorAll('i.on').length, 24, '3 rows of 8 dots');
assert.equal($('array').style.gridTemplateColumns, 'repeat(8, var(--d))', 'fewer rows than columns');
g.extend(2);
assert.equal($('sumChip').textContent, 'Just 2 numbers. Slide back');
g.extend(1);
g.release();
assert.equal(st.score, 15);
await sleep(1000);
assert.ok(document.querySelector('.bubble') && document.querySelector('.bubble').textContent.includes('two numbers'), 'tells her what changed');

// settings
$('gameMenu').click();
$('musicSw').checked = false;
$('musicSw').dispatchEvent(new w.Event('change'));
assert.equal(g.save.music, false);
$('menuClose').click();
await sleep(300);
assert.deepEqual(errors, []);
console.log('ui ok');
process.exit(0);
