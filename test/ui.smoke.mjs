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

// hint lights a chain
$('hintBtn').click();
assert.ok(document.querySelectorAll('.cell.hint').length >= 2);

// back home, then subtract: red numbers
$('back').click();
assert.equal($('home').classList.contains('hidden'), false);
assert.ok(document.querySelector('.dcard.lv-easy .go').textContent === 'Continue');
tab('sub');
document.querySelector('.dcard.lv-easy .go').click();
assert.equal($('howRed').classList.contains('hidden'), false, 'red numbers note shows');
$('howClose').click();
st = g.st;
assert.equal(st.mode, 'sub-easy');
assert.ok(document.querySelectorAll('.cell.neg').length >= 15);
assert.ok(document.querySelector('.cell.neg').textContent.startsWith('−'));
for (const [i, v] of [[0, 7], [1, 5], [2, -2]]) st.cells[i].v = v;
g.sync();
g.begin(0);
g.extend(1);
assert.equal(document.querySelector('.runTip').textContent, '12');
g.extend(2);
assert.equal($('sumChip').textContent, '7 + 5 − 2 = 10');
g.release();
assert.equal(st.score, 15);

// times x3
$('back').click();
tab('times');
document.querySelectorAll('.dcard .go')[1].click();
assert.equal($('howTimes').classList.contains('hidden'), false);
$('howClose').click();
st = g.st;
assert.equal(st.mode, 'times-3');
for (const [i, v] of [[0, 24], [1, 8], [2, 3], [3, 4]]) st.cells[i].v = v;
g.sync();
g.begin(0);
g.extend(1);
assert.equal($('sumChip').textContent, '8 × ? = 24');
g.extend(2);
assert.equal($('sumChip').textContent, '3 × 8 = 24');
g.extend(3);
assert.ok(document.querySelector('.cell.link.over'), 'a 4th number is too many');
g.extend(2);
assert.deepEqual(g.chain.idx, [0, 1, 2]);
g.release();
assert.equal(st.score, 15);
assert.equal($('sumChip').textContent, '3 × 8 = 24');

// shuffle needs a second tap while moves remain
const left = st.cells.filter((c) => !c.gone).length;
$('shuffleBtn').click();
assert.equal(st.shuffles, 3);
$('shuffleBtn').click();
assert.equal(st.shuffles, 2);
assert.equal(st.cells.length, left);

// finish at the goal, win, next stage
$('finishBtn').click();
assert.equal(g.winOpen, false, 'cannot finish early');
st.score = st.target;
g.hud();
assert.ok($('finishBtn').classList.contains('ready'));
$('finishBtn').click();
assert.equal(g.winOpen, true);
g.nextStage();
assert.equal(g.st.stage, 2);
assert.equal(g.save.prog['times-3'].done, 1);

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
