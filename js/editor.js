/**
 * Continuous Text + Math Editor Core
 * Manages contenteditable document, inline/block <math-field> nodes,
 * seamless cursor transitions, Markdown shortcuts, and Smart LaTeX Paste.
 */

import { createMathNode, insertLatexIntoField, clearMathColor } from './math-engine.js?v=16';
import { sanitizeDocumentHtml } from './sanitize.js?v=16';
import { blocksFromClipboard, rangeToClipboard } from './rich-clipboard.js?v=16';

const ZWSP = '\u200B';

// Interface parts that act on the formula being edited: focus moving there keeps it active
const MATH_UI = '#math-pill, #math-code-panel, #matrix-picker-popover, #math-toolbar, #text-toolbar, .color-popover, #suggestion-box';

// Characters, formulas and block starts of some nodes, each with the caret position right after it
function tokenize(nodes) {
  const tokens = [];
  const walk = (node) => {
    if (node.nodeType === 3) {
      Array.from({ length: node.length }, (_, i) => tokens.push({ key: node.data[i], node, offset: i + 1 }));
    } else if (node.nodeType === 1) {
      if (node.classList.contains('math-node')) {
        const index = Array.prototype.indexOf.call(node.parentNode.childNodes, node);
        tokens.push({ key: `math:${node.dataset.mode}:${node.dataset.latex}`, node: node.parentNode, offset: index + 1, math: node });
        return;
      }
      if (/^(P|DIV|H[1-6]|LI|UL|OL|TD)$/.test(node.tagName)) tokens.push({ key: `<${node.tagName}>`, node, offset: 0 });
      node.childNodes.forEach(walk);
    }
  };
  nodes.forEach(walk);
  return tokens;
}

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
      this._edited();
      return true;
    }

    // Flush any pending unsaved typing state before undoing
    clearTimeout(this._historyTimer);
    const current = this.serialize();
    if (this.undoStack.length > 0 && this.undoStack[this.undoStack.length - 1] !== current) {
      this.undoStack.push(current);
      this.redoStack = [];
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
      this._edited();
      return true;
    }

    if (this.redoStack.length === 0) return false;
    const next = this.redoStack.pop();
    this.undoStack.push(next);
    this._restoreSnapshot(next);
    return true;
  }

  /**
   * Go back to a snapshot, rebuilding only the top-level blocks that differ (recreating every
   * <math-field> takes over half a second in a long document) and leaving the caret at the change.
   */
  _restoreSnapshot(html) {
    clearTimeout(this._historyTimer);
    this._isRestoringHistory = true;
    try {
      this._clearActiveMath();
      const holder = document.createElement('div');
      holder.append(sanitizeDocumentHtml(html || '<p><br></p>'));

      const oldNodes = Array.from(this.el.childNodes);
      const newNodes = Array.from(holder.childNodes);
      const oldKeys = this._serializedClone().childNodes;
      // Parsed HTML never has split text nodes; the live document does, around formulas
      oldKeys.forEach((n) => n.normalize());
      const same = (i, j) => oldKeys[i].isEqualNode(newNodes[j]);
      let head = 0;
      while (head < oldNodes.length && head < newNodes.length && same(head, head)) head++;
      let tail = 0;
      while (tail < Math.min(oldNodes.length, newNodes.length) - head
        && same(oldNodes.length - 1 - tail, newNodes.length - 1 - tail)) tail++;

      const removed = oldNodes.slice(head, oldNodes.length - tail);
      const added = newNodes.slice(head, newNodes.length - tail);
      const before = tokenize(Array.from(oldKeys).slice(head, oldNodes.length - tail));
      const after = tokenize(added);

      const next = oldNodes[oldNodes.length - tail] || null;
      removed.forEach((n) => n.remove());
      added.forEach((n) => this.el.insertBefore(n, next));

      // The caret belongs right after the last thing that differs between both versions
      let common = 0;
      while (common < Math.min(before.length, after.length)
        && before[before.length - 1 - common].key === after[after.length - 1 - common].key) common++;
      const spot = after[after.length - 1 - common] || null;

      const caret = document.createRange();
      if (spot) caret.setStart(spot.node, spot.offset);
      else if (added[0]?.nodeType === 1) caret.setStart(added[0], 0);
      else caret.selectNodeContents(this.el.childNodes[Math.max(0, head - 1)] || this.el);
      if (!spot && !added.length) caret.collapse(false);
      else caret.collapse(true);
      // Boundaries inside `.math-node` placeholders are about to be replaced: remember them by node
      const mathSpot = spot?.math || null;

      const wrappers = this._hydrate(added.flatMap((n) => (
        n.nodeType !== 1 ? [] : n.classList.contains('math-node') ? [n] : Array.from(n.querySelectorAll('.math-node'))
      )));

      this.el.focus();
      if (mathSpot) {
        this.exitMathNode(wrappers.get(mathSpot), 'forward');
      } else {
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(caret);
      }
      const at = window.getSelection().anchorNode;
      (at?.nodeType === 1 ? at : at?.parentElement)?.scrollIntoView?.({ block: 'nearest' });

      // What was rebuilt may serialize slightly differently; without this it would count as an edit
      this.undoStack[this.undoStack.length - 1] = this.serialize();
      this._edited();
    } finally {
      this._isRestoringHistory = false;
    }
  }

  /** Tell the app something changed (every edit ends here) */
  _edited() {
    this.updateEmptyState();
    this.options.onChange?.();
  }

  /** The placeholder shows while the document is a single blank paragraph */
  updateEmptyState() {
    const only = this.el.firstElementChild;
    const blank = this.el.childElementCount <= 1
      && (!only || /^(P|DIV)$/.test(only.tagName))
      && !this.el.querySelector('.math-node, img, hr, table')
      && !this.el.textContent.replace(/\u200B/g, '').trim();
    this.el.classList.toggle('is-empty', blank);
  }

  _clearActiveMath() {
    if (!this.activeMathField) return;
    this.activeMathField = null;
    this.activeMathWrapper = null;
    this.options.onMathBlur?.();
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
          if (!stillInSame && !activeEl?.closest?.(MATH_UI) && this.activeMathField === mf) {
            this._clearActiveMath();
          }
        }, 120);
      },
      onChange: () => {
        this.recordSnapshot(false);
        this._edited();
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

    // Focus going anywhere but the formula or its tools ends the editing of that formula
    // (its own blur event is long past when focus leaves from the code panel, for instance)
    document.addEventListener('focusin', (ev) => {
      if (!this.activeMathField || this.activeMathWrapper.contains(ev.target)) return;
      if (!ev.target.closest?.(MATH_UI)) this._clearActiveMath();
    });

    this.el.addEventListener('input', () => {
      this.recordSnapshot(false);
      this._edited();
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
        if (!this._tryLiteralDollar()) this.insertMathAtCaret('', 'inline');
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

    // Paste: our own prose + formulas, or text holding $...$ / $$...$$ / \(...\) / \[...\]
    this.el.addEventListener('paste', (ev) => {
      if (ev.target.closest?.('.math-node') || !ev.clipboardData) return;
      const blocks = blocksFromClipboard(ev.clipboardData);
      if (!blocks?.length) return;
      ev.preventDefault();
      this._insertBlocks(blocks);
    });

    // Copy / cut of a selection holding formulas (the browser would drop their content)
    const copySelection = (ev) => {
      if (ev.target.closest?.('.math-node') || !ev.clipboardData) return false;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return false;
      const payload = rangeToClipboard(sel.getRangeAt(0), this.el);
      if (!payload) return false;
      ev.clipboardData.setData('text/html', payload.html);
      ev.clipboardData.setData('text/plain', payload.text);
      ev.preventDefault();
      return true;
    };
    this.el.addEventListener('copy', copySelection);
    this.el.addEventListener('cut', (ev) => {
      if (!copySelection(ev)) return;
      this.recordSnapshot(true);
      document.execCommand('delete');
      this.recordSnapshot(true);
      this._edited();
    });

    // Native drag & drop clones <math-field>s without their value, so it would erase formulas
    this.el.addEventListener('dragstart', (ev) => {
      const sel = window.getSelection();
      if (sel?.rangeCount && sel.getRangeAt(0).cloneContents().querySelector('.math-node')) {
        ev.preventDefault();
      }
    });
  }

  /** `\$` in prose is a plain dollar sign, as in LaTeX and Markdown */
  _tryLiteralDollar() {
    const sel = window.getSelection();
    if (!sel?.isCollapsed || sel.anchorNode?.nodeType !== Node.TEXT_NODE) return false;
    if (sel.anchorNode.data[sel.anchorOffset - 1] !== '\\') return false;
    const range = document.createRange();
    range.setStart(sel.anchorNode, sel.anchorOffset - 1);
    range.setEnd(sel.anchorNode, sel.anchorOffset);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('insertText', false, '$');
    return true;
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
    this._edited();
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
      wrapper._splitFrom = this._placeBlock(range, wrapper);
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
    this._edited();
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
      this._edited();
      return this.activeMathField;
    }
    const { mf } = this.insertMathAtCaret('', preferredMode);
    requestAnimationFrame(() => {
      insertLatexIntoField(mf, latex);
      this._edited();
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

  /** Formulas inside the text selection */
  selectedMathFields() {
    const sel = window.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return [];
    const range = sel.getRangeAt(0);
    return Array.from(this.el.querySelectorAll('.math-node'))
      .filter((node) => range.intersectsNode(node))
      .map((node) => node.querySelector('math-field'));
  }

  /**
   * Remove colors from the formula being edited, or from every formula in the text selection.
   * Returns how many formulas changed, or null when there is no formula to act on.
   */
  clearMathColors(types) {
    const fields = this.activeMathField ? [this.activeMathField] : this.selectedMathFields();
    if (!fields.length) return null;

    this.recordSnapshot(true);
    const cleared = fields.filter((mf) => clearMathColor(mf, types)).length;
    if (cleared) {
      this.recordSnapshot(true);
      this._edited();
    }
    return cleared;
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
    this._edited();
  }

  toggleMathMode(wrapper, forceMode = null) {
    if (!wrapper) return;
    const oldMf = wrapper.querySelector('math-field');
    const latex = oldMf ? oldMf.value : '';
    const currentMode = wrapper.dataset.mode || 'inline';
    const nextMode = forceMode || (currentMode === 'inline' ? 'block' : 'inline');
    if (nextMode === currentMode) return;

    this.recordSnapshot(true);
    const { wrapper: newWrapper, mf: newMf } = createMathNode(latex, nextMode, this._mathCallbacks());

    if (nextMode === 'block') {
      const range = document.createRange();
      range.setStartBefore(wrapper);
      wrapper.remove();
      newWrapper._splitFrom = this._placeBlock(range, newWrapper);
    } else {
      const anchors = [document.createTextNode(ZWSP), newWrapper, document.createTextNode(ZWSP)];
      const { head, tail } = wrapper._splitFrom || {};
      const headIntact = head && head === wrapper.previousElementSibling;
      const tailIntact = tail && tail === wrapper.nextElementSibling;
      if (headIntact || tailIntact) {
        // Same sentence it was taken out of: join the halves again
        const home = headIntact ? head : tail;
        if (headIntact) {
          home.append(...anchors);
          if (tailIntact) {
            home.append(...tail.childNodes);
            tail.remove();
          }
        } else {
          home.prepend(...anchors);
        }
        wrapper.remove();
      } else if (wrapper.parentElement === this.el) {
        const p = document.createElement('p');
        p.append(...anchors);
        wrapper.replaceWith(p);
      } else {
        wrapper.replaceWith(...anchors);
      }
    }

    this.recordSnapshot(true);
    this._edited();
    requestAnimationFrame(() => {
      newMf.focus();
      newMf.executeCommand('moveToMathfieldEnd');
    });
  }

  /**
   * Put a block formula at a collapsed range, splitting the paragraph there so the text keeps
   * its order. Returns the halves that still hold content.
   */
  _placeBlock(range, node) {
    const isBlank = (el) => !el.textContent.replace(/\u200B/g, '').trim() && !el.querySelector('.math-node, img');
    let top = range.startContainer;
    while (top !== this.el && top.parentNode !== this.el) top = top.parentNode;

    const halves = {};
    if (top !== this.el && /^(P|DIV|H[1-3])$/.test(top.tagName || '')) {
      const rest = document.createRange();
      rest.setStart(range.startContainer, range.startOffset);
      rest.setEnd(top, top.childNodes.length);
      const tail = top.cloneNode(false);
      tail.append(rest.extractContents());
      top.after(node);
      if (isBlank(top)) top.remove();
      else halves.head = top;
      if (!isBlank(tail)) {
        node.after(tail);
        halves.tail = tail;
      }
    } else {
      range.insertNode(node);
    }
    if (node.parentElement === this.el && !node.nextElementSibling) {
      const p = document.createElement('p');
      p.innerHTML = '<br>';
      node.after(p);
    }
    return halves;
  }

  /** Replace `.math-node[data-latex]` placeholders with live <math-field>s; returns placeholder -> live node */
  _hydrate(placeholders) {
    const live = new Map();
    for (const node of Array.from(placeholders)) {
      const latex = node.dataset.latex || node.textContent.trim();
      const mode = node.dataset.mode || (node.classList.contains('math-node-block') ? 'block' : 'inline');
      const { wrapper } = createMathNode(latex, mode, this._mathCallbacks());
      node.replaceWith(wrapper);
      live.set(node, wrapper);
    }
    return live;
  }

  /** Insert pasted blocks at the caret, splitting the current paragraph when there are several */
  _insertBlocks(blocks) {
    this.recordSnapshot(true);
    const range = this._restoreOrCreateRange();
    range.deleteContents();

    const placeholders = blocks.flatMap((b) => (
      b.classList.contains('math-node') ? [b] : Array.from(b.querySelectorAll('.math-node'))
    ));
    for (const node of placeholders) {
      if (node.dataset.mode !== 'block') {
        node.before(document.createTextNode(ZWSP));
        node.after(document.createTextNode(ZWSP));
      }
    }

    const caret = document.createTextNode(ZWSP); // marks where the caret goes after pasting
    let top = range.startContainer;
    while (top !== this.el && top.parentNode !== this.el) top = top.parentNode;
    const isParagraph = /^(P|DIV|H[1-3])$/.test(top.tagName || '') && top !== this.el;

    if (blocks.length === 1 && blocks[0].tagName === 'P') {
      const frag = document.createDocumentFragment();
      frag.append(...blocks[0].childNodes, caret);
      range.insertNode(frag);
    } else if (isParagraph) {
      const rest = document.createRange();
      rest.setStart(range.startContainer, range.startOffset);
      rest.setEnd(top, top.childNodes.length);
      const tail = top.cloneNode(false);
      tail.append(rest.extractContents());

      const queue = [...blocks];
      if (queue[0].tagName === 'P') top.append(...queue.shift().childNodes);
      const lastBlock = queue[queue.length - 1];
      if (lastBlock?.tagName === 'P') {
        queue.pop();
        tail.prepend(...lastBlock.childNodes, caret);
      } else {
        tail.prepend(caret);
      }
      top.after(...queue, tail);
      if (!top.textContent.replace(/\u200B/g, '').trim() && !top.querySelector('.math-node')) top.remove();
    } else {
      // Inside a list item (or straight in the editor root): keep lines apart with <br>
      const frag = document.createDocumentFragment();
      blocks.forEach((block, i) => {
        if (top === this.el) {
          frag.append(block);
        } else if (block.tagName === 'P' || /^H[1-3]$/.test(block.tagName)) {
          if (i > 0 && blocks[i - 1].tagName === 'P') frag.append(document.createElement('br'));
          frag.append(...block.childNodes);
        } else {
          frag.append(block);
        }
      });
      if (top === this.el) {
        const p = document.createElement('p');
        p.append(caret);
        frag.append(p);
      } else {
        frag.append(caret);
      }
      range.insertNode(frag);
    }

    this._hydrate(placeholders);

    const sel = window.getSelection();
    const after = document.createRange();
    after.setStart(caret, caret.length);
    sel.removeAllRanges();
    sel.addRange(after);
    this.recordSnapshot(true);
    this._edited();
  }

  /** Give focus back to the prose, at the place the caret was last seen */
  restoreCaret() {
    const saved = this.savedRange?.cloneRange();
    this.el.focus();
    if (saved && this.el.contains(saved.commonAncestorContainer)) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(saved);
    }
  }

  /**
   * Serialize editor DOM to portable HTML (stores data-latex on each math node)
   */
  serialize() {
    return this._serializedClone().innerHTML;
  }

  _serializedClone() {
    const clone = this.el.cloneNode(true);
    const liveNodes = this.el.querySelectorAll('.math-node');
    const cloneNodes = clone.querySelectorAll('.math-node');

    cloneNodes.forEach((cNode, idx) => {
      const liveMf = liveNodes[idx]?.querySelector('math-field');
      // A <math-field> that is not upgraded yet has no value: keep the LaTeX we already know
      const latex = typeof liveMf?.value === 'string' ? liveMf.value : (cNode.dataset.latex || '');
      cNode.classList.remove('is-focused');
      cNode.dataset.latex = latex;
      cNode.innerHTML = '';
    });

    return clone;
  }

  /**
   * Load serialized HTML and hydrate all .math-node elements into live <math-field>s
   */
  load(html, { preserveHistory = false } = {}) {
    this.activeMathField = null;
    this.activeMathWrapper = null;
    this.options.onMathBlur?.();

    this.el.replaceChildren(sanitizeDocumentHtml(html || ''));
    if (!this.el.hasChildNodes()) this.el.innerHTML = '<p><br></p>';

    this._hydrate(this.el.querySelectorAll('.math-node'));

    if (!preserveHistory) {
      clearTimeout(this._historyTimer);
      this.undoStack = [this.serialize()];
      this.redoStack = [];
    }
    this.updateEmptyState();
  }
}
