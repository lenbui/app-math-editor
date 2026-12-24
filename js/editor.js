/**
 * Continuous Text + Math Editor Core
 * Manages contenteditable document, inline/block <math-field> nodes,
 * seamless cursor transitions, Markdown shortcuts, and Smart LaTeX Paste.
 */

import { createMathNode, insertLatexIntoField } from './math-engine.js?v=8';

const ZWSP = '\u200B';

export class MathDocumentEditor {
  constructor(editorEl, options = {}) {
    this.el = editorEl;
    this.options = options;
    this.activeMathField = null;
    this.activeMathWrapper = null;
    this.savedRange = null;

    // Reliable document-level Undo / Redo history (Chrome's native contenteditable undo
    // stack breaks whenever DOM nodes like <math-field> are inserted/removed programmatically)
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = 80;
    this._historyTimer = null;
    this._isRestoringHistory = false;

    this._bindEvents();
  }

  recordSnapshot(immediate = false) {
    if (this._isRestoringHistory) return;
    const commit = () => {
      const snap = this.serialize();
      const top = this.undoStack[this.undoStack.length - 1];
      if (snap !== top) {
        this.undoStack.push(snap);
        if (this.undoStack.length > this.maxHistory) {
          this.undoStack.shift();
        }
        this.redoStack = [];
      }
    };

    clearTimeout(this._historyTimer);
    if (immediate) {
      commit();
    } else {
      this._historyTimer = setTimeout(commit, 350);
    }
  }

  undo() {
    // If focused inside a <math-field> that has its own internal undo steps, undo inside it first
    const mf = this.activeMathField;
    if (mf && this.el.contains(mf) && typeof mf.canUndo === 'function' && mf.canUndo()) {
      mf.executeCommand('undo');
      this.recordSnapshot(false);
      this.options.onChange?.();
      return true;
    }

    // Flush any pending unsaved typing state before undoing
    clearTimeout(this._historyTimer);
    const current = this.serialize();
    if (this.undoStack.length > 0 && this.undoStack[this.undoStack.length - 1] !== current) {
      this.undoStack.push(current);
    }

    if (this.undoStack.length <= 1) return false;
    const popped = this.undoStack.pop();
    this.redoStack.push(popped);
    const prev = this.undoStack[this.undoStack.length - 1];
    this._restoreSnapshot(prev);
    return true;
  }

  redo() {
    const mf = this.activeMathField;
    if (mf && this.el.contains(mf) && typeof mf.canRedo === 'function' && mf.canRedo()) {
      mf.executeCommand('redo');
      this.recordSnapshot(false);
      this.options.onChange?.();
      return true;
    }

    if (this.redoStack.length === 0) return false;
    const next = this.redoStack.pop();
    this.undoStack.push(next);
    this._restoreSnapshot(next);
    return true;
  }

  _restoreSnapshot(html) {
    this._isRestoringHistory = true;
    try {
      this.load(html, { preserveHistory: true });
      // Place caret at end of editor so user can keep typing/undoing smoothly
      this.el.focus();
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(this.el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
      this.options.onChange?.();
    } finally {
      this._isRestoringHistory = false;
    }
  }

  _mathCallbacks() {
    return {
      onExit: (wrapper, direction) => this.exitMathNode(wrapper, direction),
      onDeleteEmpty: (wrapper) => this.removeMathNode(wrapper),
      onUpgradeToBlock: (wrapper, mf) => this.toggleMathMode(wrapper, 'block'),
      onOpenSuggestion: (mf) => this.options.onOpenSuggestion?.(mf),
      onCopyLatex: (mf) => this.options.onCopyLatex?.(mf),
      onToggleCode: (mf, wrapper) => this.options.onToggleCode?.(mf, wrapper),
      onSelectionChange: (mf, wrapper) => this.options.onMathSelectionChange?.(mf, wrapper),
      onFocus: (mf, wrapper) => {
        this.activeMathField = mf;
        this.activeMathWrapper = wrapper;
        this.options.onMathFocus?.(mf, wrapper);
      },
      onBlur: (mf, wrapper) => {
        // Delay clearing slightly so clicks on floating pill/toolbar still see activeMathField
        setTimeout(() => {
          const activeEl = document.activeElement;
          const stillInSame = activeEl === mf || wrapper.contains(activeEl);
          const inUi = activeEl?.closest?.('#math-pill, #math-code-panel, #matrix-picker-popover, #math-toolbar, #text-toolbar, .color-popover, #suggestion-box');
          if (!stillInSame && !inUi) {
            if (this.activeMathField === mf) {
              this.activeMathField = null;
              this.activeMathWrapper = null;
            }
            this.options.onMathBlur?.();
          }
        }, 120);
      },
      onChange: () => {
        this.recordSnapshot(false);
        this.options.onChange?.();
      },
      onUndo: () => this.undo(),
      onRedo: () => this.redo(),
    };
  }

  _bindEvents() {
    // Save text selection range whenever user moves caret in text
    document.addEventListener('selectionchange', () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (this.el.contains(range.commonAncestorContainer)) {
        const inMath = range.commonAncestorContainer.nodeType === 1
          ? range.commonAncestorContainer.closest('.math-node')
          : range.commonAncestorContainer.parentElement?.closest('.math-node');
        if (!inMath) {
          this.savedRange = range.cloneRange();
        }
      }
    });

    this.el.addEventListener('input', () => {
      this.recordSnapshot(false);
      this.options.onChange?.();
    });

    this.el.addEventListener('keydown', (ev) => {
      // Ignore events originating inside a <math-field>
      if (ev.target.closest?.('.math-node')) return;

      // Reliable Undo (Ctrl+Z) & Redo (Ctrl+Y / Ctrl+Shift+Z)
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey) {
        const k = ev.key.toLowerCase();
        if (k === 'z' && !ev.shiftKey) {
          ev.preventDefault();
          this.undo();
          return;
        }
        if (k === 'y' || (k === 'z' && ev.shiftKey)) {
          ev.preventDefault();
          this.redo();
          return;
        }
      }

      // Trigger inline math with `$`
      if (ev.key === '$' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        this.insertMathAtCaret('', 'inline');
        return;
      }

      // Ctrl+M (inline) / Ctrl+Shift+M (block)
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'm') {
        ev.preventDefault();
        this.insertMathAtCaret('', ev.shiftKey ? 'block' : 'inline');
        return;
      }

      // Ctrl+Space opens suggestion box (will auto-create inline math)
      if (ev.code === 'Space' && (ev.ctrlKey || ev.metaKey)) {
        ev.preventDefault();
        this.options.onOpenSuggestion?.(null);
        return;
      }

      // Markdown block shortcuts on Space (#, ##, ###, -, *, 1.)
      if (ev.key === ' ' && !ev.ctrlKey && !ev.metaKey) {
        if (this._tryMarkdownShortcut()) {
          ev.preventDefault();
          return;
        }
      }

      // Seamless entry into adjacent math node with ArrowLeft / ArrowRight / Backspace
      if (ev.key === 'ArrowLeft' || ev.key === 'Backspace') {
        if (this._tryEnterAdjacentMath('backward', ev.key === 'Backspace')) {
          ev.preventDefault();
          return;
        }
      }
      if (ev.key === 'ArrowRight') {
        if (this._tryEnterAdjacentMath('forward', false)) {
          ev.preventDefault();
          return;
        }
      }
    });

    // Smart Paste: parse $...$ / $$...$$ / \(...\) / \[...\] into live math-fields
    this.el.addEventListener('paste', (ev) => {
      if (ev.target.closest?.('.math-node')) return;
      const text = ev.clipboardData?.getData('text/plain');
      if (!text) return;

      const hasMath = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([^\n]+?\\\))/.test(text);
      if (hasMath) {
        ev.preventDefault();
        this._insertSmartLatexText(text);
        this.options.onChange?.();
      }
    });
  }

  _tryMarkdownShortcut() {
    const sel = window.getSelection();
    if (!sel || !sel.isCollapsed || sel.rangeCount === 0) return false;

    const range = sel.getRangeAt(0);
    const node = range.startContainer;
    if (node.nodeType !== Node.TEXT_NODE) return false;

    const prefix = node.textContent.slice(0, range.startOffset).replace(/\u200B/g, '');
    const map = {
      '#': { cmd: 'formatBlock', val: 'H1' },
      '##': { cmd: 'formatBlock', val: 'H2' },
      '###': { cmd: 'formatBlock', val: 'H3' },
      '-': { cmd: 'insertUnorderedList', val: null },
      '*': { cmd: 'insertUnorderedList', val: null },
      '1.': { cmd: 'insertOrderedList', val: null },
    };

    const action = map[prefix];
    if (!action) return false;

    // Only trigger at the very start of the line/block
    const block = node.parentElement?.closest('p, div, h1, h2, h3, li');
    if (block && block !== this.el && block.textContent.replace(/\u200B/g, '').trim() !== prefix) {
      return false;
    }

    // Delete the markdown trigger characters
    const delRange = document.createRange();
    delRange.setStart(node, 0);
    delRange.setEnd(node, range.startOffset);
    sel.removeAllRanges();
    sel.addRange(delRange);
    document.execCommand('delete');

    document.execCommand(action.cmd, false, action.val);
    this.options.onChange?.();
    return true;
  }

  _tryEnterAdjacentMath(direction, isBackspace) {
    const sel = window.getSelection();
    if (!sel || !sel.isCollapsed || sel.rangeCount === 0) return false;

    const range = sel.getRangeAt(0);
    const { startContainer, startOffset } = range;

    let candidate = null;

    if (startContainer.nodeType === Node.TEXT_NODE) {
      const text = startContainer.textContent;
      if (direction === 'backward') {
        const before = text.slice(0, startOffset).replace(/\u200B/g, '');
        if (before.length === 0) {
          candidate = startContainer.previousSibling;
        }
      } else {
        const after = text.slice(startOffset).replace(/\u200B/g, '');
        if (after.length === 0) {
          candidate = startContainer.nextSibling;
        }
      }
    } else if (startContainer.nodeType === Node.ELEMENT_NODE) {
      if (direction === 'backward' && startOffset > 0) {
        candidate = startContainer.childNodes[startOffset - 1];
      } else if (direction === 'forward' && startOffset < startContainer.childNodes.length) {
        candidate = startContainer.childNodes[startOffset];
      }
    }

    if (candidate && candidate.nodeType === Node.ELEMENT_NODE && candidate.classList.contains('math-node')) {
      const mf = candidate.querySelector('math-field');
      if (mf) {
        mf.focus();
        if (direction === 'backward') {
          mf.executeCommand('moveToMathfieldEnd');
          if (isBackspace && !mf.value.trim()) {
            this.removeMathNode(candidate);
          }
        } else {
          mf.executeCommand('moveToMathfieldStart');
        }
        return true;
      }
    }
    return false;
  }

  _restoreOrCreateRange() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const current = sel.getRangeAt(0);
      if (this.el.contains(current.commonAncestorContainer)) {
        const inMath = current.commonAncestorContainer.nodeType === 1
          ? current.commonAncestorContainer.closest('.math-node')
          : current.commonAncestorContainer.parentElement?.closest('.math-node');
        if (!inMath) return current;
      }
    }
    if (this.savedRange && this.el.contains(this.savedRange.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(this.savedRange);
      return this.savedRange;
    }
    // Fallback: end of editor
    this.el.focus();
    const range = document.createRange();
    range.selectNodeContents(this.el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    return range;
  }

  insertMathAtCaret(latex = '', mode = 'inline') {
    this.recordSnapshot(true);
    const range = this._restoreOrCreateRange();
    range.deleteContents();

    const { wrapper, mf } = createMathNode(latex, mode, this._mathCallbacks());

    if (mode === 'block') {
      // Insert block math cleanly and ensure a paragraph after it
      const afterPara = document.createElement('p');
      afterPara.innerHTML = '<br>';

      const currentBlock = range.startContainer.nodeType === 1
        ? range.startContainer.closest('p, div, h1, h2, h3')
        : range.startContainer.parentElement?.closest('p, div, h1, h2, h3');

      if (currentBlock && currentBlock !== this.el && currentBlock.parentElement === this.el) {
        currentBlock.insertAdjacentElement('afterend', wrapper);
        wrapper.insertAdjacentElement('afterend', afterPara);
        if (!currentBlock.textContent.replace(/\u200B/g, '').trim() && !currentBlock.querySelector('.math-node')) {
          currentBlock.remove();
        }
      } else {
        range.insertNode(wrapper);
        wrapper.insertAdjacentElement('afterend', afterPara);
      }
    } else {
      const beforeAnchor = document.createTextNode(ZWSP);
      const afterAnchor = document.createTextNode(ZWSP);
      const frag = document.createDocumentFragment();
      frag.appendChild(beforeAnchor);
      frag.appendChild(wrapper);
      frag.appendChild(afterAnchor);
      range.insertNode(frag);
    }

    this.recordSnapshot(true);
    this.options.onChange?.();
    requestAnimationFrame(() => {
      mf.focus();
      if (latex) {
        mf.executeCommand('moveToMathfieldEnd');
      }
    });
    return { wrapper, mf };
  }

  /**
   * Insert a LaTeX snippet into active math-field, or create a new inline/block math-field
   */
  insertLatex(latex, preferredMode = 'inline') {
    if (this.activeMathField && this.el.contains(this.activeMathField)) {
      insertLatexIntoField(this.activeMathField, latex);
      this.options.onChange?.();
      return this.activeMathField;
    }
    const { mf } = this.insertMathAtCaret('', preferredMode);
    requestAnimationFrame(() => {
      insertLatexIntoField(mf, latex);
      this.options.onChange?.();
    });
    return mf;
  }

  exitMathNode(wrapper, direction = 'forward') {
    const sel = window.getSelection();
    const range = document.createRange();

    if (wrapper.dataset.mode === 'block') {
      let target = direction === 'backward' ? wrapper.previousElementSibling : wrapper.nextElementSibling;
      if (!target || target.classList.contains('math-node')) {
        const p = document.createElement('p');
        p.innerHTML = '<br>';
        wrapper.insertAdjacentElement(direction === 'backward' ? 'beforebegin' : 'afterend', p);
        target = p;
      }
      this.el.focus();
      range.selectNodeContents(target);
      range.collapse(direction !== 'backward');
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }

    // Inline math exit
    let anchor = direction === 'backward' ? wrapper.previousSibling : wrapper.nextSibling;
    if (!anchor || anchor.nodeType !== Node.TEXT_NODE) {
      anchor = document.createTextNode(ZWSP);
      wrapper.parentNode.insertBefore(anchor, direction === 'backward' ? wrapper : wrapper.nextSibling);
    }

    this.el.focus();
    const offset = direction === 'backward' ? anchor.textContent.length : Math.min(1, anchor.textContent.length);
    range.setStart(anchor, offset);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  removeMathNode(wrapper) {
    if (!wrapper || !wrapper.parentNode) return;
    this.recordSnapshot(true);
    const prev = wrapper.previousSibling;
    const parent = wrapper.parentNode;
    wrapper.remove();

    this.activeMathField = null;
    this.activeMathWrapper = null;
    this.options.onMathBlur?.();

    this.el.focus();
    const sel = window.getSelection();
    const range = document.createRange();
    if (prev && prev.nodeType === Node.TEXT_NODE) {
      range.setStart(prev, prev.textContent.length);
    } else if (prev) {
      range.setStartAfter(prev);
    } else {
      range.setStart(parent, 0);
    }
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    this.recordSnapshot(true);
    this.options.onChange?.();
  }

  toggleMathMode(wrapper, forceMode = null) {
    if (!wrapper) return;
    const oldMf = wrapper.querySelector('math-field');
    const latex = oldMf ? oldMf.value : '';
    const currentMode = wrapper.dataset.mode || 'inline';
    const nextMode = forceMode || (currentMode === 'inline' ? 'block' : 'inline');
    if (nextMode === currentMode) return;

    const { wrapper: newWrapper, mf: newMf } = createMathNode(latex, nextMode, this._mathCallbacks());

    if (nextMode === 'block') {
      const parentBlock = wrapper.parentElement?.closest('p, div, h1, h2, h3');
      if (parentBlock && parentBlock !== this.el && parentBlock.parentElement === this.el) {
        parentBlock.insertAdjacentElement('afterend', newWrapper);
        wrapper.remove();
        if (!parentBlock.textContent.replace(/\u200B/g, '').trim() && !parentBlock.querySelector('.math-node')) {
          parentBlock.remove();
        }
      } else {
        wrapper.replaceWith(newWrapper);
      }
      if (!newWrapper.nextElementSibling) {
        const p = document.createElement('p');
        p.innerHTML = '<br>';
        newWrapper.insertAdjacentElement('afterend', p);
      }
    } else {
      const p = document.createElement('p');
      p.appendChild(document.createTextNode(ZWSP));
      p.appendChild(newWrapper);
      p.appendChild(document.createTextNode(ZWSP));
      wrapper.replaceWith(p);
    }

    this.options.onChange?.();
    requestAnimationFrame(() => {
      newMf.focus();
      newMf.executeCommand('moveToMathfieldEnd');
    });
  }

  _insertSmartLatexText(rawText) {
    const tokenRegex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([^\n]+?\\\))/g;
    const parts = rawText.split(tokenRegex).filter((p) => p !== '');
    const range = this._restoreOrCreateRange();
    range.deleteContents();

    const frag = document.createDocumentFragment();
    for (const part of parts) {
      if ((part.startsWith('$$') && part.endsWith('$$')) || (part.startsWith('\\[') && part.endsWith('\\]'))) {
        const latex = part.slice(2, -2).trim();
        const { wrapper } = createMathNode(latex, 'block', this._mathCallbacks());
        frag.appendChild(wrapper);
      } else if ((part.startsWith('$') && part.endsWith('$')) || (part.startsWith('\\(') && part.endsWith('\\)'))) {
        const latex = part.slice(1, -1).trim();
        frag.appendChild(document.createTextNode(ZWSP));
        const { wrapper } = createMathNode(latex, 'inline', this._mathCallbacks());
        frag.appendChild(wrapper);
        frag.appendChild(document.createTextNode(ZWSP));
      } else {
        frag.appendChild(document.createTextNode(part));
      }
    }
    range.insertNode(frag);
    range.collapse(false);
  }

  /**
   * Serialize editor DOM to portable HTML (stores data-latex on each math node)
   */
  serialize() {
    const clone = this.el.cloneNode(true);
    const liveNodes = this.el.querySelectorAll('.math-node');
    const cloneNodes = clone.querySelectorAll('.math-node');

    cloneNodes.forEach((cNode, idx) => {
      const liveMf = liveNodes[idx]?.querySelector('math-field');
      const latex = liveMf ? liveMf.value : (cNode.dataset.latex || '');
      cNode.classList.remove('is-focused');
      cNode.dataset.latex = latex;
      cNode.innerHTML = '';
    });

    return clone.innerHTML;
  }

  /**
   * Load serialized HTML and hydrate all .math-node elements into live <math-field>s
   */
  load(html, { preserveHistory = false } = {}) {
    this.activeMathField = null;
    this.activeMathWrapper = null;
    this.options.onMathBlur?.();

    this.el.innerHTML = html || '<p><br></p>';

    const placeholders = Array.from(this.el.querySelectorAll('.math-node'));
    for (const node of placeholders) {
      const latex = node.dataset.latex || node.textContent.trim();
      const mode = node.dataset.mode || (node.classList.contains('math-node-block') ? 'block' : 'inline');
      const { wrapper } = createMathNode(latex, mode, this._mathCallbacks());
      node.replaceWith(wrapper);
    }

    if (!preserveHistory) {
      clearTimeout(this._historyTimer);
      this.undoStack = [this.serialize()];
      this.redoStack = [];
    }
  }
}
