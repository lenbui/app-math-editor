// Run: node --test "tests/*.test.js"
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { MATH_COMMANDS, searchCommands } from '../js/commands.js';
import { hasEmptySlot, toDelimitedLatex, toPortableLatex } from '../js/latex-normalize.js';
import { DocumentStore } from '../js/storage.js';
import { isBrowserShortcut } from '../js/browser-guard.js';
import { isAllowedOrigin, parseOpenMessage } from '../js/embed-protocol.js';
import { NAMED_COLORS, TEXT_COLORS, BG_COLORS, colorNameOrHex } from '../js/colors.js';

/* ---------- Suggestion ranking ---------- */

test('typing a command name exactly always picks that command', () => {
  for (const item of MATH_COMMANDS) {
    assert.equal(searchCommands(item.cmd)[0], item, item.cmd);
    assert.equal(searchCommands(`\\${item.cmd}`)[0], item, item.cmd);
  }
});

test('names that used to pick something else', () => {
  const pick = (q) => searchCommands(q)[0]?.latex;
  assert.equal(pick('le'), '\\le');
  assert.equal(pick('in'), '\\in');
  assert.equal(pick('Delta'), '\\Delta');
  assert.equal(pick('psi'), '\\psi');
  assert.equal(pick('chi'), '\\chi');
});

test('Vietnamese keywords and prefixes still work', () => {
  assert.equal(searchCommands('he')[0].cmd, 'cases');
  assert.equal(searchCommands('ma tran')[0].cmd, 'mat2');
  assert.equal(searchCommands('phân số')[0].cmd, 'frac');
  assert.equal(searchCommands('alig')[0].cmd, 'align');
  assert.equal(searchCommands('').length, 14);
  assert.equal(searchCommands('khongcolenhnay').length, 0);
});

/* ---------- Portable LaTeX ---------- */

test('MathLive-only commands become standard LaTeX', () => {
  assert.equal(toPortableLatex('f\\left(x\\right)\\differentialD x'), 'f\\left(x\\right)\\mathrm{d}x');
  assert.equal(toPortableLatex('\\exponentialE^{\\imaginaryI\\pi}'), '\\mathrm{e}^{\\mathrm{i}\\pi}');
  assert.equal(toPortableLatex('x^\\imaginaryI'), 'x^{\\mathrm{i}}');
  assert.equal(toPortableLatex('f^{\\doubleprime}(x)'), 'f^{\\prime\\prime}(x)');
});

test('placeholders are unwrapped, nested ones included', () => {
  assert.equal(toPortableLatex('\\frac{a}{\\placeholder{}}'), '\\frac{a}{{}}');
  assert.equal(toPortableLatex('\\placeholder[id][x]{a+\\placeholder{b}}'), '{a+{b}}');
  assert.ok(hasEmptySlot('\\sqrt{\\placeholder{}}'));
  assert.ok(!hasEmptySlot('\\placeholder{x}'));
});

test('ordinary LaTeX is untouched, delimiters follow the mode', () => {
  const tex = '\\begin{cases} x + 2y = 5 \\\\ 3x - y = 1 \\end{cases}';
  assert.equal(toPortableLatex(tex), tex);
  assert.equal(toDelimitedLatex('x^2', 'inline'), '$x^2$');
  assert.equal(toDelimitedLatex('x^2', 'block'), '$$x^2$$');
  assert.equal(toPortableLatex(undefined), '');
});

/* ---------- Storage ---------- */

const KEY = 'mathpad_docs_v1';
let data;
let quota;

beforeEach(() => {
  data = new Map();
  quota = Infinity;
  globalThis.localStorage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (String(v).length > quota) throw new Error('QuotaExceededError');
      data.set(k, String(v));
    },
  };
});

const stored = () => JSON.parse(data.get(KEY));
const titles = () => stored().map((d) => d.title);

test('two tabs do not overwrite each other', () => {
  const a = new DocumentStore();
  const b = new DocumentStore();
  a.create('A', '<p>a</p>');
  b.create('B', '<p>b</p>');
  a.updateActive({ title: 'A2', content: '<p>a2</p>' });
  assert.deepEqual(titles().sort(), ['A2', 'B', 'Hướng dẫn nhanh MathPad']);
});

test('the same document edited in two tabs keeps both versions', async () => {
  const a = new DocumentStore();
  a.create('Chung', '<p>0</p>');
  const b = new DocumentStore();
  await new Promise((r) => setTimeout(r, 5));
  a.updateActive({ title: 'Chung', content: '<p>từ A</p>' });
  const result = b.updateActive({ title: 'Chung', content: '<p>từ B</p>' });
  assert.equal(result.conflict, true);
  const contents = stored().map((d) => d.content);
  assert.ok(contents.includes('<p>từ A</p>') && contents.includes('<p>từ B</p>'));
  assert.equal(b.updateActive({ title: 'x', content: '<p>tiếp</p>' }).conflict, false);
});

test('refresh tells whether the active document changed elsewhere', async () => {
  const a = new DocumentStore();
  const b = new DocumentStore();
  a.create('Khác', '<p></p>');
  assert.equal(b.refresh(), false);
  assert.ok(b.docs.some((d) => d.title === 'Khác'));
  a.setActive(b.activeId);
  await new Promise((r) => setTimeout(r, 5));
  a.updateActive({ title: 'đổi', content: '<p>đổi</p>' });
  assert.equal(b.refresh(), true);
});

test('unreadable data is set aside, not destroyed', () => {
  data.set(KEY, '[{"id":"x","content":"quý gi');
  const store = new DocumentStore();
  assert.equal(data.get(store.corruptBackupKey), '[{"id":"x","content":"quý gi');
  assert.deepEqual(titles(), ['Hướng dẫn nhanh MathPad']);
});

test('unreadable data that cannot be set aside is never overwritten', () => {
  data.set(KEY, 'hỏng'.repeat(50));
  quota = 100;
  const store = new DocumentStore();
  quota = Infinity;
  assert.throws(() => store.create('Mới'), /xuất tài liệu/);
  assert.equal(data.get(KEY), 'hỏng'.repeat(50));
});

test('a full storage throws and leaves everything as it was', () => {
  const store = new DocumentStore();
  const before = data.get(KEY);
  quota = 10;
  assert.throws(() => store.updateActive({ title: 't', content: 'dài'.repeat(99) }), /đã đầy/);
  assert.throws(() => store.create('Mới'), /đã đầy/);
  assert.equal(data.get(KEY), before);
  assert.equal(store.docs.length, 1);
  const out = JSON.parse(store.exportSingleJson({ title: 't', content: 'chưa lưu' }));
  assert.equal(out.doc.content, 'chưa lưu');
});

test('removing the last document leaves a blank one', () => {
  const store = new DocumentStore();
  const doc = store.remove(store.activeId);
  assert.equal(store.docs.length, 1);
  assert.equal(doc.content, '<p><br></p>');
});

test('importing rejects files whose documents have no text content', () => {
  const store = new DocumentStore();
  assert.equal(store.importJson('{"title":5,"content":"<p>a</p>"}').activeDoc.title, '5');
  assert.throws(() => store.importJson('{"type":"mathpad-doc","doc":{"title":"x","content":{}}}'), /không hợp lệ/);
  assert.throws(() => store.importJson('{"type":"mathpad-backup","docs":[null]}'), /không hợp lệ/);
  assert.equal(store.docs.length, 2);
});

/* ---------- Embedding ---------- */

test('only this machine and listed origins may drive the embedded editor', () => {
  const own = 'https://mathpad.example.com';
  for (const ok of ['http://localhost:5180', 'http://127.0.0.1:5181', 'http://[::1]:80', 'http://a.localhost', own]) {
    assert.ok(isAllowedOrigin(ok, own), ok);
  }
  for (const no of ['https://evil.com', 'https://localhost.evil.com', 'http://127.0.0.1.evil.com', 'null', '', undefined, 'file://']) {
    assert.ok(!isAllowedOrigin(no, own), String(no));
  }
  assert.ok(isAllowedOrigin('https://studio.example.com', own, ['https://studio.example.com']));
});

test('open message: delimiters are removed and decide the mode', () => {
  const open = (latex, mode) => parseOpenMessage({ mathpad: 1, type: 'open', latex, mode });
  assert.deepEqual(open(' $x^2$ ', 'block'), { latex: 'x^2', mode: 'inline', theme: 'light' });
  assert.deepEqual(open('$$x$$'), { latex: 'x', mode: 'block', theme: 'light' });
  assert.deepEqual(open('\\[x\\]'), { latex: 'x', mode: 'block', theme: 'light' });
  assert.deepEqual(open('\\(x\\)'), { latex: 'x', mode: 'inline', theme: 'light' });
  assert.deepEqual(open('a+b', 'block'), { latex: 'a+b', mode: 'block', theme: 'light' });
  assert.equal(open({}).latex, '');
  assert.equal(parseOpenMessage({ type: 'open' }), null);
  assert.equal(parseOpenMessage(null), null);
});

/* ---------- Colors ---------- */

test('colors are written by name only when they are exactly a shared name', () => {
  assert.equal(colorNameOrHex('red'), 'red');
  assert.equal(colorNameOrHex('rgb(0, 128, 0)'), 'green');
  assert.equal(colorNameOrHex('#F00'), 'red');
  assert.equal(colorNameOrHex('rgb(220, 38, 38)'), '#dc2626');
  for (const none of ['', null, 'inherit', 'transparent', 'rgba(0, 0, 0, 0)', 'constructor']) {
    assert.equal(colorNameOrHex(none), null, String(none));
  }
  for (const { names } of [TEXT_COLORS, BG_COLORS]) {
    assert.ok(names.every((name) => NAMED_COLORS[name]));
  }
});

/* ---------- Browser shortcuts ---------- */

test('browser shortcuts are blocked, typing and useful keys are not', () => {
  const press = (combo, options) => {
    const parts = combo.split('+');
    return isBrowserShortcut({
      key: parts.pop(), ctrlKey: parts.includes('Ctrl'), shiftKey: parts.includes('Shift'), altKey: parts.includes('Alt'),
    }, options);
  };
  for (const combo of ['Ctrl+f', 'Ctrl+S', 'Ctrl+Shift+O', 'Ctrl+Shift+Delete', 'F3', 'F7', 'Alt+ArrowLeft', 'Alt+d', 'Ctrl+u']) {
    assert.ok(press(combo), combo);
  }
  for (const combo of ['f', 'F', 'F5', 'F12', 'Ctrl+r', 'Ctrl+p', 'Ctrl+c', 'Ctrl+v', 'Ctrl+z', 'Ctrl+a', 'Ctrl+Shift+i', 'Ctrl+Alt+e', 'ArrowLeft', 'Alt+c']) {
    assert.ok(!press(combo), combo);
  }
  assert.ok(!press('Ctrl+u', { inText: true }));
  assert.ok(!press('Alt+ArrowLeft', { mac: true }));
});
