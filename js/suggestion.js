/**
 * Mathcha-style `\` Suggestion Box
 * Supports Vietnamese/English keyword search, rendered static math previews,
 * keyboard navigation, and custom raw LaTeX fallback.
 */

import { renderStaticMath } from './math-engine.js?v=8';

function toPreviewLatex(item) {
  if (item.preview) return item.preview;
  return item.latex.replace(/#\?/g, '\\square');
}

export const MATH_COMMANDS = [
  // Cấu trúc phổ biến
  { cmd: 'frac', symbol: 'a/b', desc: 'Phân số (fraction)', keywords: 'phan so chia', latex: '\\frac{#?}{#?}' },
  { cmd: 'sqrt', symbol: '√x', desc: 'Căn bậc 2 (square root)', keywords: 'can bac hai', latex: '\\sqrt{#?}' },
  { cmd: 'nroot', symbol: 'ⁿ√x', desc: 'Căn bậc n (nth root)', keywords: 'can bac n', latex: '\\sqrt[#?]{#?}' },
  { cmd: 'cases', symbol: '{', desc: 'Hệ phương trình / hàm từng khúc', keywords: 'he phuong trinh ngoac nhon', latex: '\\begin{cases} #? \\\\ #? \\end{cases}' },
  { cmd: 'align', symbol: '≡', desc: 'Căn lề nhiều dòng (aligned)', keywords: 'can le nhieu dong bien doi', latex: '\\begin{aligned} #? &= #? \\\\ &= #? \\end{aligned}' },
  { cmd: 'mat2', symbol: '[2×2]', desc: 'Ma trận 2×2 ngoặc vuông', keywords: 'ma tran matrix bmatrix', latex: '\\begin{bmatrix} #? & #? \\\\ #? & #? \\end{bmatrix}' },
  { cmd: 'mat3', symbol: '[3×3]', desc: 'Ma trận 3×3 ngoặc vuông', keywords: 'ma tran matrix bmatrix', latex: '\\begin{bmatrix} #? & #? & #? \\\\ #? & #? & #? \\\\ #? & #? & #? \\end{bmatrix}' },
  { cmd: 'pmat', symbol: '(2×2)', desc: 'Ma trận 2×2 ngoặc tròn', keywords: 'ma tran pmatrix', latex: '\\begin{pmatrix} #? & #? \\\\ #? & #? \\end{pmatrix}' },
  { cmd: 'det', symbol: '|A|', desc: 'Định thức ma trận 2×2', keywords: 'dinh thuc vmatrix determinant', latex: '\\begin{vmatrix} #? & #? \\\\ #? & #? \\end{vmatrix}' },
  { cmd: 'binom', symbol: '(n k)', desc: 'Tổ hợp nhị thức C(n,k)', keywords: 'to hop nhi thuc', latex: '\\binom{#?}{#?}' },

  // Giải tích
  { cmd: 'dint', symbol: '∫ᵇₐ', desc: 'Tích phân xác định', keywords: 'tich phan xac dinh integral', latex: '\\int_{#?}^{#?} #? \\, dx' },
  { cmd: 'int', symbol: '∫', desc: 'Tích phân bất định', keywords: 'tich phan nguyen ham', latex: '\\int #? \\, dx' },
  { cmd: 'iint', symbol: '∬', desc: 'Tích phân bội hai', keywords: 'tich phan boi hai', latex: '\\iint_{#?} #? \\, dA' },
  { cmd: 'oint', symbol: '∮', desc: 'Tích phân đường cong kín', keywords: 'tich phan duong', latex: '\\oint_{#?} #?' },
  { cmd: 'dsum', symbol: '∑ⁿᵢ', desc: 'Tổng chạy từ i=1 đến n', keywords: 'tong sigma sum', latex: '\\sum_{i=1}^{n} #?' },
  { cmd: 'sum', symbol: '∑', desc: 'Tổng (cận tùy chọn)', keywords: 'tong sigma', latex: '\\sum_{#?}^{#?} #?' },
  { cmd: 'prod', symbol: '∏', desc: 'Tích (product)', keywords: 'tich pi lon', latex: '\\prod_{#?}^{#?} #?' },
  { cmd: 'lim', symbol: 'lim', desc: 'Giới hạn (limit)', keywords: 'gioi han', latex: '\\lim_{#? \\to #?} #?' },
  { cmd: 'liminf', symbol: 'lim∞', desc: 'Giới hạn khi x → ∞', keywords: 'gioi han vo cuc', latex: '\\lim_{x \\to \\infty} #?' },
  { cmd: 'deriv', symbol: 'dy/dx', desc: 'Đạo hàm bậc nhất', keywords: 'dao ham vi phan', latex: '\\frac{d#?}{dx}' },
  { cmd: 'pderiv', symbol: '∂f/∂x', desc: 'Đạo hàm riêng phần', keywords: 'dao ham rieng partial', latex: '\\frac{\\partial #?}{\\partial #?}' },

  // Dấu mũ, vector, chú thích
  { cmd: 'vec', symbol: 'x⃗', desc: 'Vector mũi tên', keywords: 'vecto mui ten', latex: '\\vec{#?}' },
  { cmd: 'overrightarrow', symbol: 'AB⃗', desc: 'Vector đoạn thẳng AB', keywords: 'vecto doan thang', latex: '\\overrightarrow{#?}' },
  { cmd: 'hat', symbol: 'x̂', desc: 'Dấu mũ (hat)', keywords: 'mu uoc luong', latex: '\\hat{#?}' },
  { cmd: 'bar', symbol: 'x̄', desc: 'Gạch ngang trên (trung bình / liên hợp)', keywords: 'trung binh lien hop ngang', latex: '\\bar{#?}' },
  { cmd: 'overline', symbol: 'AB̅', desc: 'Gạch ngang dài trên biểu thức', keywords: 'gach ngang phu dinh', latex: '\\overline{#?}' },
  { cmd: 'underbrace', symbol: '⎵', desc: 'Ngoặc nhọn ghi chú phía dưới', keywords: 'ghi chu duoi', latex: '\\underbrace{#?}_{#?}' },
  { cmd: 'overbrace', symbol: '⎴', desc: 'Ngoặc nhọn ghi chú phía trên', keywords: 'ghi chu tren', latex: '\\overbrace{#?}^{#?}' },
  { cmd: 'boxed', symbol: '□', desc: 'Đóng khung kết quả', keywords: 'dong khung ket qua', latex: '\\boxed{#?}' },
  { cmd: 'text', symbol: 'Aa', desc: 'Chữ thường trong công thức', keywords: 'van ban chu text', latex: '\\text{#?}' },

  // Tập hợp & Quan hệ
  { cmd: 'mathbb', symbol: 'ℝ', desc: 'Ký hiệu tập số (R, N, Z, Q, C)', keywords: 'tap so thuc', latex: '\\mathbb{#?}' },
  { cmd: 'forall', symbol: '∀', desc: 'Với mọi (for all)', keywords: 'voi moi', latex: '\\forall' },
  { cmd: 'exists', symbol: '∃', desc: 'Tồn tại (exists)', keywords: 'ton tai', latex: '\\exists' },
  { cmd: 'in', symbol: '∈', desc: 'Thuộc tập hợp', keywords: 'thuoc', latex: '\\in' },
  { cmd: 'notin', symbol: '∉', desc: 'Không thuộc tập hợp', keywords: 'khong thuoc', latex: '\\notin' },
  { cmd: 'subset', symbol: '⊂', desc: 'Tập con', keywords: 'tap con', latex: '\\subset' },
  { cmd: 'subseteq', symbol: '⊆', desc: 'Tập con hoặc bằng', keywords: 'tap con bang', latex: '\\subseteq' },
  { cmd: 'cup', symbol: '∪', desc: 'Hợp hai tập hợp (union)', keywords: 'hop', latex: '\\cup' },
  { cmd: 'cap', symbol: '∩', desc: 'Giao hai tập hợp (intersection)', keywords: 'giao', latex: '\\cap' },
  { cmd: 'emptyset', symbol: '∅', desc: 'Tập rỗng', keywords: 'tap rong', latex: '\\emptyset' },

  // Mũi tên & Phép toán
  { cmd: 'rightarrow', symbol: '→', desc: 'Mũi tên phải (tiến tới)', keywords: 'mui ten tien toi', latex: '\\rightarrow' },
  { cmd: 'Rightarrow', symbol: '⇒', desc: 'Suy ra', keywords: 'suy ra', latex: '\\Rightarrow' },
  { cmd: 'Leftrightarrow', symbol: '⇔', desc: 'Tương đương', keywords: 'tuong duong khi va chi khi', latex: '\\Leftrightarrow' },
  { cmd: 'le', symbol: '≤', desc: 'Nhỏ hơn hoặc bằng', keywords: 'nho hon bang', latex: '\\le' },
  { cmd: 'ge', symbol: '≥', desc: 'Lớn hơn hoặc bằng', keywords: 'lon hon bang', latex: '\\ge' },
  { cmd: 'ne', symbol: '≠', desc: 'Khác', keywords: 'khac khong bang', latex: '\\ne' },
  { cmd: 'approx', symbol: '≈', desc: 'Xấp xỉ', keywords: 'xap xi gan bang', latex: '\\approx' },
  { cmd: 'equiv', symbol: '≡', desc: 'Đồng nhất / đồng dư', keywords: 'dong du dong nhat', latex: '\\equiv' },
  { cmd: 'infty', symbol: '∞', desc: 'Vô cực (infinity)', keywords: 'vo cuc vo cung', latex: '\\infty' },
  { cmd: 'pm', symbol: '±', desc: 'Cộng trừ', keywords: 'cong tru', latex: '\\pm' },
  { cmd: 'times', symbol: '×', desc: 'Dấu nhân (×)', keywords: 'nhan tich co huong', latex: '\\times' },
  { cmd: 'cdot', symbol: '·', desc: 'Dấu chấm nhân (·)', keywords: 'nhan vo huong cham', latex: '\\cdot' },

  // Hình học & Góc
  { cmd: 'angle', symbol: '∠', desc: 'Ký hiệu góc', keywords: 'goc hinh hoc', latex: '\\angle' },
  { cmd: 'perp', symbol: '⊥', desc: 'Vuông góc', keywords: 'vuong goc', latex: '\\perp' },
  { cmd: 'parallel', symbol: '∥', desc: 'Song song', keywords: 'song song', latex: '\\parallel' },
  { cmd: 'triangle', symbol: '△', desc: 'Tam giác', keywords: 'tam giac', latex: '\\triangle' },
  { cmd: 'degree', symbol: '°', desc: 'Độ (góc / nhiệt độ)', keywords: 'do goc', latex: '^\\circ' },

  // Hy Lạp
  { cmd: 'alpha', symbol: 'α', desc: 'Alpha', keywords: 'hy lap greek', latex: '\\alpha' },
  { cmd: 'beta', symbol: 'β', desc: 'Beta', keywords: 'hy lap greek', latex: '\\beta' },
  { cmd: 'gamma', symbol: 'γ', desc: 'Gamma', keywords: 'hy lap greek', latex: '\\gamma' },
  { cmd: 'delta', symbol: 'δ', desc: 'Delta thường', keywords: 'hy lap greek', latex: '\\delta' },
  { cmd: 'Delta', symbol: 'Δ', desc: 'Delta hoa (biệt thức / biến thiên)', keywords: 'biet thuc bien thien hy lap', latex: '\\Delta' },
  { cmd: 'epsilon', symbol: 'ε', desc: 'Epsilon', keywords: 'hy lap greek', latex: '\\varepsilon' },
  { cmd: 'theta', symbol: 'θ', desc: 'Theta (góc)', keywords: 'goc hy lap greek', latex: '\\theta' },
  { cmd: 'lambda', symbol: 'λ', desc: 'Lambda (trị riêng / bước sóng)', keywords: 'tri rieng hy lap greek', latex: '\\lambda' },
  { cmd: 'mu', symbol: 'μ', desc: 'Mu', keywords: 'hy lap greek', latex: '\\mu' },
  { cmd: 'pi', symbol: 'π', desc: 'Pi', keywords: 'hy lap greek', latex: '\\pi' },
  { cmd: 'sigma', symbol: 'σ', desc: 'Sigma thường (độ lệch chuẩn)', keywords: 'do lech chuan hy lap', latex: '\\sigma' },
  { cmd: 'phi', symbol: 'φ', desc: 'Phi', keywords: 'hy lap greek', latex: '\\varphi' },
  { cmd: 'omega', symbol: 'ω', desc: 'Omega thường', keywords: 'hy lap greek', latex: '\\omega' },
  { cmd: 'Omega', symbol: 'Ω', desc: 'Omega hoa', keywords: 'hy lap greek', latex: '\\Omega' },
];

export class SuggestionBox {
  constructor(boxEl, inputEl, listEl, onSelect) {
    this.box = boxEl;
    this.input = inputEl;
    this.list = listEl;
    this.onSelect = onSelect;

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
    this.box.classList.add('hidden');
    if (refocusTarget && this.targetMathField) {
      this.targetMathField.focus();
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
    // Strip any leading backslashes in case the user typed `\alpha` instead of `alpha`
    const q = this.input.value.trim().replace(/^\\+/, '').toLowerCase();
    if (!q) {
      this.filtered = MATH_COMMANDS.slice(0, 14);
    } else {
      this.filtered = MATH_COMMANDS.filter((item) => {
        return (
          item.cmd.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q) ||
          (item.keywords && item.keywords.toLowerCase().includes(q))
        );
      }).sort((a, b) => {
        const aStarts = a.cmd.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.cmd.toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts;
      });
    }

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
