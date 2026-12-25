/**
 * MathLive engine configuration and <math-field> factory
 */

import { namedColorMap } from './colors.js?v=15';
import { convertLatexToMarkup } from 'https://cdn.jsdelivr.net/npm/mathlive@0.111.4/+esm';
import { toDelimitedLatex } from './latex-normalize.js?v=15';

/**
 * Render a LaTeX expression into static MathLive HTML markup for buttons & icons
 */
export function renderStaticMath(latex) {
  try {
    return convertLatexToMarkup(latex, { defaultMode: 'math' });
  } catch {
    return latex;
  }
}

// The array the caret is in, as MathLive's own row/column commands see it. That is not public API
// (MathLive is pinned), so without it fall back to "the formula has a grid somewhere".
function isCaretInGrid(mf) {
  const model = mf._mathfield?.model;
  if (model && 'parentEnvironment' in model) return Boolean(model.parentEnvironment);
  return /\\begin\{([bpvBV]?matrix|cases|aligned|array)\}/.test(mf.value || '');
}

/**
 * Inspect the current selection (or atom at caret) inside <math-field>
 * to synchronize toolbar active states (Bold, Italic, Matrix/Grid controls).
 */
export function getMathSelectionFormatState(mf) {
  if (!mf) return { isBold: false, isItalic: false, isMatrixOrGrid: false };
  const isMatrixOrGrid = isCaretInGrid(mf);

  let sample = '';
  try {
    sample = mf.getValue(mf.selection, 'latex') || '';
    if (!sample && typeof mf.position === 'number' && mf.position > 0) {
      sample = mf.getValue([mf.position - 1, mf.position], 'latex') || '';
    }
  } catch {
    sample = '';
  }

  const isBold = /\\(mathbf|boldsymbol|textbf|bm)\b/.test(sample);
  const isExplicitUpright = /\\(mathrm|textup|textnormal|operatorname|text)\b/.test(sample);
  const isItalic = sample ? !isExplicitUpright && !/\\mathbf\b/.test(sample) : true;

  return { isBold, isItalic, isMatrixOrGrid };
}

/**
 * Build a multi-row × multi-column LaTeX template for matrices, cases, aligned, or arrays
 */
export function buildGridLatex(env, rows, cols) {
  const r = Math.max(1, Math.min(12, parseInt(rows, 10) || 2));
  const c = Math.max(1, Math.min(12, parseInt(cols, 10) || 2));

  const rowStrings = [];
  for (let i = 0; i < r; i++) {
    const cells = [];
    for (let j = 0; j < c; j++) {
      if (env === 'aligned' && j > 0 && j % 2 === 1) {
        cells.push('= #?');
      } else {
        cells.push('#?');
      }
    }
    rowStrings.push(cells.join(' & '));
  }

  const body = rowStrings.join(' \\\\ ');
  if (env === 'array') {
    const colSpec = 'c'.repeat(c);
    return `\\begin{array}{${colSpec}} ${body} \\end{array}`;
  }
  return `\\begin{${env}} ${body} \\end{${env}}`;
}

// MathLive 0.111.4's ArrayAtom.addColumnAfter() calls makeEmptyCell(this) without the
// withPlaceholder flag (unlike addRowAfter), leaving new column cells blank with no □ box.
// Fill each empty cell in the inserted column with \placeholder{} so all cells show □.
function fillInsertedColumnPlaceholders(mf, model, beforeCols) {
  const array = model?.parentEnvironment;
  if (!array || array.isMultiline || array.colCount === beforeCols) return false;

  const branch = model.at(model.position)?.parentBranch;
  if (!Array.isArray(branch) || branch.length !== 2) return false;
  const [targetRow, newCol] = branch;

  for (let r = 0; r < array.rowCount; r++) {
    const cell = array.getCell(r, newCol);
    if (cell && cell.length === 1 && cell[0]?.type === 'first') {
      model.position = model.offsetOf(cell[0]);
      mf.insert('\\placeholder{}', {
        format: 'latex',
        insertionMode: 'replaceSelection',
        selectionMode: 'after',
        silenceNotifications: true,
      });
    }
  }

  const targetCell = array.getCell(targetRow, newCol);
  if (targetCell?.length) {
    model.setPositionHandlingPlaceholder(
      model.offsetOf(targetCell[targetCell.length - 1])
    );
    mf.selection = model.selection;
  }
  return true;
}

/**
 * Execute MathLive matrix/table row & column editing commands
 */
export function executeGridAction(mf, action) {
  if (!mf) return false;
  const map = {
    'add-row': 'addRowAfter',
    'remove-row': 'removeRow',
    'add-col': 'addColumnAfter',
    'remove-col': 'removeColumn',
  };
  const cmd = map[action];
  if (!cmd) return false;
  mf.focus();

  if (action !== 'add-col') return mf.executeCommand(cmd);

  const mathfield = mf._mathfield;
  const model = mathfield?.model;
  const beforeCols = model?.parentEnvironment?.colCount;

  mathfield?.stopCoalescingUndo?.();
  mathfield?.stopRecording?.();
  let ok = false;
  let filled = false;
  try {
    ok = mf.executeCommand(cmd);
    if (ok && model) {
      filled = fillInsertedColumnPlaceholders(mf, model, beforeCols);
    }
  } finally {
    mathfield?.startRecording?.();
  }
  if (ok && filled) mathfield?.snapshot?.();
  return ok;
}

let configured = false;

export function initMathEngine() {
  if (configured) return;
  configured = true;

  if (window.MathfieldElement) {
    window.MathfieldElement.fontsDirectory = 'https://cdn.jsdelivr.net/npm/mathlive@0.111.4/fonts';
    window.MathfieldElement.soundsDirectory = null;
  }

  // Intercept `\` at the window capture phase — BEFORE MathLive's Shadow DOM sees it!
  window.addEventListener('keydown', (ev) => {
    if (ev.key === '\\' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const path = ev.composedPath ? ev.composedPath() : [];
      const mf = path.find((el) => el?.tagName === 'MATH-FIELD');
      if (mf && typeof mf._openSuggestionCb === 'function') {
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        mf._openSuggestionCb(mf);
      }
    }
  }, { capture: true });
}

export const CUSTOM_INLINE_SHORTCUTS = {
  '->': '\\rightarrow',
  '<-': '\\leftarrow',
  '=>': '\\Rightarrow',
  '<=>': '\\Leftrightarrow',
  '<=': '\\le',
  '>=': '\\ge',
  '!=': '\\ne',
  '~=': '\\approx',
  'inf': '\\infty',
  'pm': '\\pm',
  'mp': '\\mp',
  'xx': '\\times',
  'cdot': '\\cdot',
  'sum': '\\sum_{#?}^{#?}',
  'int': '\\int_{#?}^{#?}',
  'prod': '\\prod_{#?}^{#?}',
  'lim': '\\lim_{#? \\to #?}',
  'sqrt': '\\sqrt{#?}',
  'cbrt': '\\sqrt[3]{#?}',
  'forall': '\\forall',
  'exists': '\\exists',
  'in': '\\in',
  'notin': '\\notin',
  'sub': '\\subset',
  'sube': '\\subseteq',
  'cup': '\\cup',
  'cap': '\\cap',
  'RR': '\\mathbb{R}',
  'NN': '\\mathbb{N}',
  'ZZ': '\\mathbb{Z}',
  'QQ': '\\mathbb{Q}',
  'CC': '\\mathbb{C}',
};

/**
 * Create a wrapped <math-field> element (inline or block)
 */
export function createMathNode(latex = '', mode = 'inline', callbacks = {}) {
  initMathEngine();

  const isBlock = mode === 'block';
  const wrapper = document.createElement(isBlock ? 'div' : 'span');
  wrapper.className = `math-node ${isBlock ? 'math-node-block' : 'math-node-inline'}`;
  wrapper.setAttribute('contenteditable', 'false');
  wrapper.dataset.mode = mode;

  const mf = document.createElement('math-field');
  // Before the content is parsed, which is when colors are resolved
  mf.colorMap = namedColorMap;
  mf.backgroundColorMap = namedColorMap;
  mf._openSuggestionCb = (target) => callbacks.onOpenSuggestion?.(target);
  // Prevent browser drag-and-drop from hijacking mouse text selection inside formula
  mf.addEventListener('dragstart', (ev) => ev.preventDefault());
  // Set initial LaTeX as textContent so MathLive parses it immediately on mount
  if (latex) {
    mf.textContent = latex;
  }
  mf.setAttribute('math-virtual-keyboard-policy', 'manual');

  // Apply JS properties safely only after <math-field> is connected to the DOM
  const configureMountedField = () => {
    if (!mf.isConnected) return;
    try {
      mf.smartFence = true;
      mf.smartSuperscript = true;
      mf.removeExtraneousParentheses = true;
      mf.mathModeSpace = '\\:';
      // Text put on the clipboard by Ctrl+C / Ctrl+X (MathLive keeps its own lossless format beside it)
      mf.onExport = (_mf, tex) => toDelimitedLatex(tex, wrapper.dataset.mode);
      mf.inlineShortcuts = {
        ...(mf.inlineShortcuts || {}),
        ...CUSTOM_INLINE_SHORTCUTS,
      };
      // Disable MathLive's built-in `\` -> raw latex mode so our Suggestion Box owns `\` cleanly
      if (Array.isArray(mf.keybindings)) {
        mf.keybindings = mf.keybindings.filter((kb) => {
          const k = String(kb.key || '').toLowerCase();
          const cmd = Array.isArray(kb.command) ? kb.command.join(' ') : String(kb.command || '');
          if (k === '\\' || k.includes('backslash')) return false;
          if (cmd.includes('switchMode') && cmd.includes('latex')) return false;
          return true;
        });
      }
      if (latex && mf.value !== latex) {
        mf.value = latex;
      }
    } catch (err) {
      console.warn('MathLive configure deferred:', err);
    }
  };

  mf.addEventListener('mount', configureMountedField, { once: true });
  // Fallback in case mount event already fired synchronously on insertion
  queueMicrotask(() => {
    if (mf.isConnected) configureMountedField();
  });

  // Seamless arrow-key exit from math-field back to document text
  mf.addEventListener('move-out', (ev) => {
    ev.preventDefault();
    const dir = ev.detail?.direction || 'forward';
    if (dir === 'backward' || dir === 'upward') {
      callbacks.onExit?.(wrapper, 'backward');
    } else {
      callbacks.onExit?.(wrapper, 'forward');
    }
  });

  // Guard: if MathLive ever switches to raw `latex` mode (e.g. via `\`), immediately cancel it
  // by deleting the raw `\` and opening our Mathcha-style Suggestion Box instead.
  mf.addEventListener('mode-change', () => {
    if (mf.mode === 'latex') {
      try {
        mf.executeCommand('deleteBackward');
      } catch { /* ignore */ }
      if (mf.mode === 'latex') {
        try { mf.mode = 'math'; } catch { /* ignore */ }
      }
      callbacks.onOpenSuggestion?.(mf);
    }
  });

  // Block `\` in beforeinput as well so MathLive never inserts a raw `\` into the field
  mf.addEventListener('beforeinput', (ev) => {
    if (ev.data === '\\') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      callbacks.onOpenSuggestion?.(mf);
    }
  }, { capture: true });

  // Capture-phase keydown so we intercept `\` and shortcuts BEFORE MathLive's internal Shadow DOM handler
  mf.addEventListener('keydown', (ev) => {
    // Typing `$` inside an empty inline math-field upgrades it to block math ($$)
    if (ev.key === '$' && wrapper.dataset.mode === 'inline' && !mf.value.trim()) {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      callbacks.onUpgradeToBlock?.(wrapper, mf);
      return;
    }

    // Backslash opens Mathcha-style Suggestion Box (prevent MathLive's built-in `\` latex mode)
    if (ev.key === '\\' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      callbacks.onOpenSuggestion?.(mf);
      return;
    }

    // Ctrl+Space also opens Suggestion Box
    if (ev.code === 'Space' && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      callbacks.onOpenSuggestion?.(mf);
      return;
    }

    // Escape or Shift+Enter exits math field smoothly to text
    if (ev.key === 'Escape' || (ev.key === 'Enter' && ev.shiftKey)) {
      ev.preventDefault();
      ev.stopPropagation();
      callbacks.onExit?.(wrapper, 'forward');
      return;
    }

    // Backspace on an empty math-field deletes it
    if (ev.key === 'Backspace' && !mf.value.trim()) {
      ev.preventDefault();
      ev.stopPropagation();
      callbacks.onDeleteEmpty?.(wrapper);
      return;
    }

    // Ctrl+Z (Undo) / Ctrl+Y / Ctrl+Shift+Z (Redo) inside math-field:
    // use MathLive's internal undo if available, otherwise fall back to document undo
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey) {
      const k = ev.key.toLowerCase();
      if (k === 'z' && !ev.shiftKey) {
        if (typeof mf.canUndo !== 'function' || !mf.canUndo()) {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          callbacks.onUndo?.();
          return;
        }
      } else if (k === 'y' || (k === 'z' && ev.shiftKey)) {
        if (typeof mf.canRedo !== 'function' || !mf.canRedo()) {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          callbacks.onRedo?.();
          return;
        }
      }
    }

    // Ctrl+B / Ctrl+I / Ctrl+E inside math-field
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey) {
      const k = ev.key.toLowerCase();
      if (k === 'b') {
        ev.preventDefault();
        ev.stopPropagation();
        applyMathStyle(mf, 'bold');
        callbacks.onChange?.();
        callbacks.onSelectionChange?.(mf, wrapper);
        return;
      }
      if (k === 'i') {
        ev.preventDefault();
        ev.stopPropagation();
        applyMathStyle(mf, 'italic');
        callbacks.onChange?.();
        callbacks.onSelectionChange?.(mf, wrapper);
        return;
      }
      if (k === 'e') {
        ev.preventDefault();
        ev.stopPropagation();
        callbacks.onToggleCode?.(mf, wrapper);
        return;
      }
    }

    // Ctrl+Shift+C copies LaTeX of the active formula
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'c') {
      ev.preventDefault();
      ev.stopPropagation();
      callbacks.onCopyLatex?.(mf);
    }
  }, { capture: true });

  mf.addEventListener('focusin', () => {
    wrapper.classList.add('is-focused');
    callbacks.onFocus?.(mf, wrapper);
  });

  mf.addEventListener('focusout', () => {
    wrapper.classList.remove('is-focused');
    callbacks.onBlur?.(mf, wrapper);
  });

  mf.addEventListener('input', () => {
    callbacks.onChange?.();
    callbacks.onSelectionChange?.(mf, wrapper);
  });

  mf.addEventListener('selection-change', () => {
    callbacks.onSelectionChange?.(mf, wrapper);
  });

  wrapper.appendChild(mf);
  return { wrapper, mf };
}

/**
 * Insert a LaTeX template into a <math-field> and focus first placeholder
 */
export function insertLatexIntoField(mf, latex) {
  if (!mf) return;
  mf.focus();
  // If MathLive is still in raw latex mode, exit it cleanly before inserting rendered LaTeX
  let guard = 0;
  while (mf.mode === 'latex' && guard < 10) {
    guard++;
    try {
      mf.executeCommand('deleteBackward');
    } catch {
      break;
    }
  }
  if (mf.mode === 'latex') {
    try { mf.mode = 'math'; } catch { /* ignore */ }
  }
  mf.insert(latex, {
    format: 'latex',
    insertionMode: 'replaceSelection',
    selectionMode: 'placeholder',
    focus: true,
  });
}

// MathLive's applyStyle() leaves no undo step, so the next Ctrl+Z would also take back the typing
// before it. snapshot() is not public API (MathLive is pinned).
function saveUndoStep(mf) {
  mf._mathfield?.snapshot?.();
}

// Over an existing color, MathLive shows a new '#rrggbb' but keeps the old one in the LaTeX, so
// that one is removed first
function setMathColors(mf, style) {
  if (!mf.selectionIsCollapsed) {
    mf.applyStyle(Object.fromEntries(Object.keys(style).map((key) => [key, 'none'])), { operation: 'set' });
  }
  mf.applyStyle(style, { operation: 'set' });
}

export function hasMathColor(mf) {
  return /\\(textcolor|colorbox|color)(?![A-Za-z])/.test(mf?.value || '');
}

/**
 * Remove text and/or background color from the selected part of a formula, or from all of it
 * when nothing colored is selected. Returns whether there was any color to remove.
 */
export function clearMathColor(mf, types = ['color', 'backgroundColor']) {
  if (!hasMathColor(mf)) return false;
  if (mf.mode === 'latex') mf.executeCommand('commit');

  const style = Object.fromEntries(types.map((type) => [type, 'none']));
  // Restyling also makes MathLive respace the LaTeX and fill in missing cells
  const content = () => mf.value.replace(/\s|\\placeholder\{\}/g, '');
  const before = content();
  const selection = mf.selection;

  if (!mf.selectionIsCollapsed) mf.applyStyle(style, { operation: 'set' });
  if (content() === before) {
    mf.selection = { ranges: [[0, mf.lastOffset]] };
    mf.applyStyle(style, { operation: 'set' });
    try { mf.selection = selection; } catch { /* the formula got shorter */ }
  }
  const cleared = content() !== before;
  if (cleared) saveUndoStep(mf);
  return cleared;
}

/**
 * Format of the first selected symbol, of the one before the caret, or of the first in the formula
 * (`whole`). Reads MathLive's atoms, which are not public API (MathLive is pinned).
 */
export function readMathFormat(mf, whole = false) {
  const model = mf._mathfield?.model;
  if (!model) return null;
  const [start, end] = whole ? [0, mf.lastOffset] : mf.selection.ranges[0];
  let at = start === end ? start : start + 1;
  while (at < mf.lastOffset && model.at(at)?.type === 'first') at++;
  const style = model.at(at)?.style || {};
  const variant = style.variantStyle || '';
  return {
    variant,
    bold: variant.startsWith('bold') || style.fontSeries === 'b',
    italic: style.fontShape === 'it',
    underline: false,
    color: style.verbatimColor || style.color || null,
    backgroundColor: style.verbatimBackgroundColor || style.backgroundColor || null,
  };
}

/** Replace the format of the selected part, or of the whole formula if nothing is selected */
export function applyMathFormat(mf, format, whole = false) {
  const selection = mf.selection;
  if (whole || mf.selectionIsCollapsed) mf.selection = { ranges: [[0, mf.lastOffset]] };
  mf.applyStyle({
    variantStyle: format.variant ?? (format.bold ? 'bold' : ''),
    fontSeries: format.bold ? 'b' : 'auto',
    fontShape: format.italic ? 'it' : 'auto',
  }, { operation: 'set' });
  setMathColors(mf, { color: format.color || 'none', backgroundColor: format.backgroundColor || 'none' });
  try { mf.selection = selection; } catch { /* the formula got shorter */ }
  saveUndoStep(mf);
}

/**
 * Apply bold, italic, text color, or background highlight inside a <math-field>.
 * Works on the current selection, or sets the typing style if selection is collapsed.
 * In MathLive, math-mode atoms use `variantStyle` ('bold' | 'italic' | 'up' | 'bolditalic'),
 * while text-mode atoms use `fontSeries` / `fontShape`.
 */
export function applyMathStyle(mf, type, value = null) {
  if (!mf || typeof mf.applyStyle !== 'function') return;
  mf.focus();

  // Ensure we are not stuck in raw LaTeX input mode
  if (mf.mode === 'latex') {
    mf.executeCommand('commit');
  }

  const before = mf.value;
  const selLatex = (() => {
    try {
      return mf.getValue(mf.selection, 'latex') || '';
    } catch {
      return '';
    }
  })();

  if (type === 'bold') {
    const isAlreadyBold = /\\(mathbf|boldsymbol|textbf|bm)\b/.test(selLatex);
    if (isAlreadyBold) {
      // '' is "no style": letters go back to math italic, digits to upright
      mf.applyStyle({ variantStyle: '', fontSeries: 'auto' }, { operation: 'set' });
    } else {
      mf.applyStyle({ variantStyle: 'bold', fontSeries: 'b' }, { operation: 'set' });
    }
  } else if (type === 'italic') {
    // In math mode, letters are italic by default; toggle between upright (\mathrm) and italic (\mathit)
    const isUpright = /\\(mathrm|textnormal|textup)\b/.test(selLatex);
    if (isUpright) {
      mf.applyStyle({ variantStyle: '', fontShape: 'auto' }, { operation: 'set' });
    } else {
      mf.applyStyle({ variantStyle: 'up', fontShape: 'n' }, { operation: 'set' });
    }
  } else if (type === 'color') {
    setMathColors(mf, { color: value || 'none' });
  } else if (type === 'backgroundColor') {
    setMathColors(mf, { backgroundColor: value || 'none' });
  }
  if (mf.value !== before) saveUndoStep(mf);
}
