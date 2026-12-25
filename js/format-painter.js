/**
 * Format painter: copy bold / italic / underline / colors from one place, then click or drag over
 * text or a formula to apply them there. Double-click the button to keep painting until Esc.
 */

import { readMathFormat, applyMathFormat } from './math-engine.js?v=16';
import { colorNameOrHex } from './colors.js?v=16';

const WORD = /[\p{L}\p{M}\p{N}_]/u;

export function initFormatPainter({ editor, button, onApplied, notify }) {
  let format = null;
  let keepPainting = false;
  let pressed = null; // { mf } while the pointer is down in the editor, mf being the formula hit

  function stop() {
    format = null;
    keepPainting = false;
    button.classList.remove('active');
    editor.el.classList.remove('is-painting');
  }

  function start() {
    format = readFormat(editor);
    if (!format) {
      notify?.('Đặt con trỏ vào chỗ có định dạng cần sao chép trước.');
      return;
    }
    button.classList.add('active');
    editor.el.classList.add('is-painting');
  }

  button.addEventListener('mousedown', (ev) => ev.preventDefault());
  button.addEventListener('click', (ev) => {
    if (ev.detail > 1) keepPainting = Boolean(format);
    else if (format) stop();
    else start();
  });

  // Pointer events: MathLive cancels them, so no mouse events come out of a formula
  editor.el.addEventListener('pointerdown', (ev) => {
    const mathNode = ev.target.closest('.math-node');
    pressed = ev.button === 0 ? { mf: mathNode?.querySelector('math-field') || null } : null;
  }, { capture: true });
  document.addEventListener('pointercancel', () => { pressed = null; });
  document.addEventListener('pointerup', () => {
    if (!format || !pressed) return;
    const { mf } = pressed;
    pressed = null;
    // The browser and MathLive settle the selection after this event
    setTimeout(() => {
      if (!format || !applyFormat(editor, format, mf)) return;
      if (!keepPainting) stop();
      onApplied?.();
    });
  }, { capture: true });

  window.addEventListener('keydown', (ev) => {
    if (!format || ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();
    stop();
  }, { capture: true });
}

function textNodesIn(range) {
  const root = range.commonAncestorContainer;
  if (root.nodeType === Node.TEXT_NODE) return [root];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!range.intersectsNode(node) || node.parentElement.closest('.math-node')) continue;
    const from = node === range.startContainer ? range.startOffset : 0;
    const to = node === range.endContainer ? range.endOffset : node.length;
    if (node.data.slice(from, to).replace(/\u200B/g, '').trim()) nodes.push(node);
  }
  return nodes;
}

function textSelection(editor) {
  const sel = window.getSelection();
  const range = sel?.rangeCount ? sel.getRangeAt(0) : null;
  return range && editor.el.contains(range.commonAncestorContainer) ? range : null;
}

function readFormat(editor) {
  if (editor.activeMathField) return readMathFormat(editor.activeMathField);
  const range = textSelection(editor);
  if (!range) return null;

  const [firstText] = range.collapsed ? [] : textNodesIn(range);
  if (!range.collapsed && !firstText) {
    const [mf] = editor.selectedMathFields();
    return mf ? readMathFormat(mf, true) : null;
  }

  // Only what was put on the text itself: a heading is bold without being formatted bold
  const format = { bold: false, italic: false, underline: false, color: null, backgroundColor: null };
  for (let el = (firstText || range.startContainer); el && el !== editor.el; el = el.parentNode) {
    if (el.nodeType !== Node.ELEMENT_NODE) continue;
    const { style, tagName } = el;
    format.bold ||= /^(B|STRONG)$/.test(tagName) || /^(bold|[6-9]00)/.test(style.fontWeight);
    format.italic ||= /^(I|EM)$/.test(tagName) || style.fontStyle === 'italic';
    format.underline ||= tagName === 'U' || /underline/.test(style.textDecoration);
    format.color ||= colorNameOrHex(style.color || (tagName === 'FONT' ? el.getAttribute('color') : ''));
    format.backgroundColor ||= colorNameOrHex(style.backgroundColor);
  }
  return format;
}

/**
 * Apply to `mf`, or to the text selection without one (a formula takes focus later than the click,
 * so what is active now may still be the previous place). Returns false when the click hit nothing
 * that can be formatted.
 */
function applyFormat(editor, format, mf) {
  const range = mf ? null : textSelection(editor);
  if (mf ? !mf.lastOffset : !range || (range.collapsed && !selectWord(range))) return false;

  editor.recordSnapshot(true);
  if (mf) {
    applyMathFormat(mf, format);
  } else {
    const fields = editor.selectedMathFields();
    const exec = (command, value) => document.execCommand(command, false, value);
    exec('removeFormat');
    exec('styleWithCSS', true);
    if (format.color) exec('foreColor', format.color);
    if (format.backgroundColor) exec('hiliteColor', format.backgroundColor);
    exec('styleWithCSS', false); // <b>, <i>, <u> are what the exporters read
    for (const command of ['bold', 'italic', 'underline']) {
      if (format[command] && !document.queryCommandState(command)) exec(command);
    }
    fields.forEach((field) => applyMathFormat(field, format, true));
  }
  editor.recordSnapshot(true);
  editor._edited();
  return true;
}

// A plain click paints the word under the caret
function selectWord(range) {
  const { startContainer: node, startOffset } = range;
  if (node.nodeType !== Node.TEXT_NODE) return false;
  let from = startOffset;
  let to = startOffset;
  while (from > 0 && WORD.test(node.data[from - 1])) from--;
  while (to < node.length && WORD.test(node.data[to])) to++;
  if (from === to) return false;
  window.getSelection().setBaseAndExtent(node, from, node, to);
  return true;
}
