/**
 * Single-formula editor for other apps (embed.html in an <iframe>). See embed-protocol.js.
 * It never reads or writes MathPad's own documents.
 */

import { blockBrowserUi } from './browser-guard.js?v=16';
import { createMathNode, insertLatexIntoField, renderStaticMath } from './math-engine.js?v=16';
import { hasEmptySlot, toDelimitedLatex, toPortableLatex } from './latex-normalize.js?v=16';
import { PALETTE_GROUPS } from './toolbar.js?v=16';
import { SuggestionBox } from './suggestion.js?v=16';
import { PROTOCOL, isAllowedOrigin, parseOpenMessage } from './embed-protocol.js?v=16';

const $ = (id) => document.getElementById(id);
const stage = $('embed-stage');
const codeInput = $('embed-code');
const status = $('embed-status');
const btnInsert = $('embed-insert');
const modeButtons = Array.from(document.querySelectorAll('[data-mode-choice]'));

const host = window.parent !== window ? window.parent : window.opener;
let hostOrigin = null; // known only after a valid `open`
let mode = 'inline';
let mf = null;
let wrapper = null;

/* ---------- Editor ---------- */

const suggestionBox = new SuggestionBox(
  $('suggestion-box'), $('suggestion-input'), $('suggestion-list'),
  (latex) => insert(latex),
);

function insert(latex) {
  insertLatexIntoField(mf, latex);
  refresh();
}

function refresh() {
  const latex = toPortableLatex(mf.value);
  if (document.activeElement !== codeInput) codeInput.value = latex;
  btnInsert.disabled = !latex || !hostOrigin;
  status.textContent = hasEmptySlot(mf.value) ? 'Công thức còn ô trống.' : '';
}

function setMode(next) {
  mode = next;
  if (wrapper) wrapper.dataset.mode = next;
  modeButtons.forEach((btn) => {
    const on = btn.dataset.modeChoice === next;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

function mountFormula(latex) {
  // Always laid out as a block here: `mode` only says how the host should place the formula
  ({ wrapper, mf } = createMathNode(latex, 'block', {
    onChange: refresh,
    onOpenSuggestion: (field) => suggestionBox.open(field),
    onToggleCode: () => codeInput.focus(),
    onCopyLatex: () => navigator.clipboard?.writeText(toPortableLatex(mf.value)).catch(() => {}),
  }));
  stage.replaceChildren(wrapper);
  setMode(mode);
  requestAnimationFrame(() => {
    refresh();
    mf.focus();
    mf.executeCommand('moveToMathfieldEnd');
  });
}

codeInput.addEventListener('input', () => {
  mf.value = codeInput.value;
  refresh();
});
codeInput.addEventListener('blur', refresh);
modeButtons.forEach((btn) => btn.addEventListener('click', () => {
  setMode(btn.dataset.modeChoice);
  mf.focus();
}));

/* ---------- Palette ---------- */

const paletteEl = $('math-palette');
const tabs = Array.from(document.querySelectorAll('.math-tab'));

function renderPalette(group) {
  tabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.group === group));
  paletteEl.replaceChildren(...PALETTE_GROUPS[group].filter((item) => item.latex).map((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'palette-btn';
    btn.title = `${item.name}  ${item.cmd}`;
    btn.setAttribute('aria-label', item.name);
    btn.innerHTML = renderStaticMath(item.preview);
    btn.addEventListener('mousedown', (ev) => ev.preventDefault());
    btn.addEventListener('click', () => insert(item.latex));
    return btn;
  }));
}

tabs.forEach((tab) => {
  tab.addEventListener('mousedown', (ev) => ev.preventDefault());
  tab.addEventListener('click', () => renderPalette(tab.dataset.group));
});

/* ---------- Host ---------- */

function reply(message) {
  if (host && hostOrigin) host.postMessage({ mathpad: PROTOCOL, ...message }, hostOrigin);
}

function submit() {
  const latex = toPortableLatex(mf.value);
  if (latex) reply({ type: 'insert', latex, mode, text: toDelimitedLatex(latex, mode) });
}

function cancel() {
  reply({ type: 'cancel' });
}

btnInsert.addEventListener('click', submit);
$('embed-cancel').addEventListener('click', cancel);

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    submit();
  } else if (ev.key === 'Escape' && !suggestionBox.isOpen()) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    cancel();
  }
}, { capture: true });

blockBrowserUi();

window.addEventListener('message', (ev) => {
  if (ev.source !== host || !isAllowedOrigin(ev.origin, window.location.origin)) return;
  const request = parseOpenMessage(ev.data);
  if (!request) return;
  hostOrigin = ev.origin;
  document.documentElement.dataset.theme = request.theme;
  mode = request.mode;
  mountFormula(request.latex);
});

renderPalette('basic');
mountFormula('');
if (host) {
  host.postMessage({ mathpad: PROTOCOL, type: 'ready' }, '*'); // carries no data, so any host may hear it
} else {
  status.textContent = 'Trang này dành cho ứng dụng khác nhúng vào. Hãy mở index.html để soạn tài liệu.';
}
