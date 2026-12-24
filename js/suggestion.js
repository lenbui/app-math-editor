/**
 * Mathcha-style `\` Suggestion Box
 * Supports Vietnamese/English keyword search, rendered static math previews,
 * keyboard navigation, and custom raw LaTeX fallback.
 */

import { renderStaticMath } from './math-engine.js?v=12';
import { searchCommands } from './commands.js?v=12';

function toPreviewLatex(item) {
  if (item.preview) return item.preview;
  return item.latex.replace(/#\?/g, '\\square');
}

export class SuggestionBox {
  constructor(boxEl, inputEl, listEl, onSelect, onCancel) {
    this.box = boxEl;
    this.input = inputEl;
    this.list = listEl;
    this.onSelect = onSelect;
    this.onCancel = onCancel;

    this.targetMathField = null;
    this.filtered = [];
    this.selectedIndex = 0;

    this._bindEvents();
  }

  _bindEvents() {
    this.input.addEventListener('input', () => {
      // Automatically strip leading `\` since the prefix `\` is already shown
      if (this.input.value.startsWith('\\')) {
        this.input.value = this.input.value.replace(/^\\+/, '');
      }
      this.selectedIndex = 0;
      this._render();
    });

    this.input.addEventListener('keydown', (ev) => {
      if (ev.key === '\\') {
        ev.preventDefault();
        return;
      }
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        if (this.filtered.length > 0) {
          this.selectedIndex = (this.selectedIndex + 1) % this.filtered.length;
          this._updateSelection();
        }
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (this.filtered.length > 0) {
          this.selectedIndex = (this.selectedIndex - 1 + this.filtered.length) % this.filtered.length;
          this._updateSelection();
        }
      } else if (ev.key === 'Enter' || ev.key === 'Tab') {
        ev.preventDefault();
        this._commitSelected();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        this.close(true);
      }
    });

    document.addEventListener('mousedown', (ev) => {
      if (!this.isOpen()) return;
      if (!this.box.contains(ev.target)) {
        this.close(false);
      }
    });
  }

  isOpen() {
    return !this.box.classList.contains('hidden');
  }

  open(mathField = null, anchorRect = null) {
    this.targetMathField = mathField;
    this.input.value = '';
    this.selectedIndex = 0;
    this._render();

    this.box.classList.remove('hidden');
    this._position(mathField, anchorRect);

    requestAnimationFrame(() => {
      this.input.focus();
    });
  }

  close(refocusTarget = false) {
    if (!this.isOpen()) return;
    // Blur before hiding: MathLive's focus() gives up (yet reports hasFocus) when the element
    // that was active at the time of the call disappears right after
    this.input.blur();
    this.box.classList.add('hidden');
    if (!refocusTarget) return;
    if (this.targetMathField) {
      this.targetMathField.focus();
    } else {
      this.onCancel?.();
    }
  }

  _position(mathField, anchorRect) {
    let rect = anchorRect;
    if (!rect && mathField) {
      rect = mathField.getBoundingClientRect();
    }
    if (!rect) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        rect = sel.getRangeAt(0).getBoundingClientRect();
      }
    }

    const boxW = this.box.offsetWidth || 340;
    const boxH = this.box.offsetHeight || 340;
    const pad = 12;

    let left = rect && rect.width + rect.height > 0 ? rect.left : (window.innerWidth - boxW) / 2;
    let top = rect && rect.width + rect.height > 0 ? rect.bottom + 8 : 140;

    if (left + boxW > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - boxW - pad);
    }
    if (top + boxH > window.innerHeight - pad) {
      top = Math.max(pad, (rect ? rect.top - boxH - 8 : pad));
    }

    this.box.style.left = `${Math.round(left)}px`;
    this.box.style.top = `${Math.round(top)}px`;
  }

  _render() {
    const q = this.input.value.trim().replace(/^\\+/, '');
    this.filtered = searchCommands(q);

    this.list.innerHTML = '';

    if (this.filtered.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'suggestion-empty';
      empty.innerHTML = q
        ? `Nhấn <kbd>Enter</kbd> để chèn trực tiếp lệnh <code>\\${this._escapeHtml(q)}</code>`
        : 'Không tìm thấy lệnh phù hợp.';
      this.list.appendChild(empty);
      return;
    }

    this.filtered.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = `suggestion-item${idx === this.selectedIndex ? ' selected' : ''}`;
      li.setAttribute('role', 'option');
      const mathHtml = renderStaticMath(toPreviewLatex(item));
      li.innerHTML = `
        <span class="suggestion-symbol">${mathHtml}</span>
        <div class="suggestion-meta">
          <div class="suggestion-cmd">\\${this._escapeHtml(item.cmd)}</div>
          <div class="suggestion-desc">${this._escapeHtml(item.desc)}</div>
        </div>
      `;
      li.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        this.selectedIndex = idx;
        this._commitSelected();
      });
      this.list.appendChild(li);
    });
  }

  _updateSelection() {
    const items = this.list.querySelectorAll('.suggestion-item');
    items.forEach((el, idx) => {
      el.classList.toggle('selected', idx === this.selectedIndex);
      if (idx === this.selectedIndex) {
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  _commitSelected() {
    const chosen = this.filtered[this.selectedIndex];
    const raw = this.input.value.trim().replace(/^\\+/, '');
    const latex = chosen ? chosen.latex : (raw ? `\\${raw}` : '');
    const target = this.targetMathField;
    this.close(false);
    if (latex) {
      this.onSelect?.(latex, target);
    }
  }

  _escapeHtml(str) {
    return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
}
