/**
 * Text Formatting Toolbar, Color Pickers, Rendered Math Palette,
 * Matrix/Grid Size Picker, Live `<>` LaTeX Code Panel, and Floating Math Action Pill
 */

import {
  applyMathStyle,
  renderStaticMath,
  getMathSelectionFormatState,
  buildGridLatex, hasMathColor,
} from './math-engine.js?v=16';

import { TEXT_COLORS, BG_COLORS, cssColorToHex } from './colors.js?v=16';
import { initFormatPainter } from './format-painter.js?v=16';

const CONTEXT_BAR_KEY = 'mathpad_context_bar_v1';

const COLOR_NAMES_KEY = 'mathpad_color_names_v1';

export const PALETTE_GROUPS = {
  basic: [
    { preview: '\\frac{a}{b}', name: 'Phân số', cmd: '\\frac{a}{b}', latex: '\\frac{#?}{#?}' },
    { preview: 'x^{n}', name: 'Lũy thừa', cmd: 'x^{n}', latex: '#?^{#?}' },
    { preview: 'x_{n}', name: 'Chỉ số dưới', cmd: 'x_{n}', latex: '#?_{#?}' },
    { preview: '\\sqrt{x}', name: 'Căn bậc 2', cmd: '\\sqrt{x}', latex: '\\sqrt{#?}' },
    { preview: '\\sqrt[n]{x}', name: 'Căn bậc n', cmd: '\\sqrt[n]{x}', latex: '\\sqrt[#?]{#?}' },
    { preview: '\\left(x\\right)', name: 'Ngoặc tròn tự giãn', cmd: '\\left( x \\right)', latex: '\\left( #? \\right)' },
    { preview: '\\left|x\\right|', name: 'Giá trị tuyệt đối', cmd: '\\left| x \\right|', latex: '\\left| #? \\right|' },
    { preview: '\\pm', name: 'Cộng trừ', cmd: '\\pm', latex: '\\pm' },
    { preview: '\\times', name: 'Nhân', cmd: '\\times', latex: '\\times' },
    { preview: '\\cdot', name: 'Chấm nhân', cmd: '\\cdot', latex: '\\cdot' },
    { preview: '\\vec{x}', name: 'Vector', cmd: '\\vec{x}', latex: '\\vec{#?}' },
    { preview: '\\bar{x}', name: 'Gạch ngang trên', cmd: '\\bar{x}', latex: '\\bar{#?}' },
  ],
  calculus: [
    { preview: '\\int_{a}^{b}', name: 'Tích phân xác định', cmd: '\\int_{a}^{b}', latex: '\\int_{#?}^{#?} #? \\, dx' },
    { preview: '\\int', name: 'Tích phân bất định', cmd: '\\int', latex: '\\int #? \\, dx' },
    { preview: '\\sum_{i=1}^{n}', name: 'Tổng chạy', cmd: '\\sum_{i=1}^{n}', latex: '\\sum_{i=1}^{n} #?' },
    { preview: '\\prod_{i=1}^{n}', name: 'Tích', cmd: '\\prod_{i=1}^{n}', latex: '\\prod_{#?}^{#?} #?' },
    { preview: '\\lim_{x\\to a}', name: 'Giới hạn', cmd: '\\lim_{x \\to a}', latex: '\\lim_{x \\to #?} #?' },
    { preview: '\\frac{dy}{dx}', name: 'Đạo hàm', cmd: '\\frac{dy}{dx}', latex: '\\frac{d#?}{dx}' },
    { preview: '\\frac{\\partial f}{\\partial x}', name: 'Đạo hàm riêng', cmd: '\\frac{\\partial f}{\\partial x}', latex: '\\frac{\\partial #?}{\\partial #?}' },
    { preview: '\\infty', name: 'Vô cực', cmd: '\\infty', latex: '\\infty' },
  ],
  structures: [
    { isMatrixPicker: true, label: '⊞ Lưới m×n', name: 'Cấu trúc nhiều hàng × cột', cmd: 'm × n' },
    { preview: '\\begin{cases} a \\\\ b \\end{cases}', name: 'Hệ phương trình', cmd: '\\begin{cases}...\\end{cases}', latex: '\\begin{cases} #? \\\\ #? \\end{cases}' },
    { preview: '\\begin{aligned} a &= b \\\\ &= c \\end{aligned}', name: 'Căn lề nhiều dòng', cmd: '\\begin{aligned}...\\end{aligned}', latex: '\\begin{aligned} #? &= #? \\\\ &= #? \\end{aligned}' },
    { preview: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}', name: 'Ma trận 2×2', cmd: '\\begin{bmatrix}...\\end{bmatrix}', latex: '\\begin{bmatrix} #? & #? \\\\ #? & #? \\end{bmatrix}' },
    { preview: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}', name: 'Định thức 2×2', cmd: '\\begin{vmatrix}...\\end{vmatrix}', latex: '\\begin{vmatrix} #? & #? \\\\ #? & #? \\end{vmatrix}' },
    { preview: '\\binom{n}{k}', name: 'Tổ hợp nhị thức', cmd: '\\binom{n}{k}', latex: '\\binom{#?}{#?}' },
    { preview: '\\boxed{x}', name: 'Đóng khung kết quả', cmd: '\\boxed{x}', latex: '\\boxed{#?}' },
    { preview: '\\text{Aa}', name: 'Chữ thường trong công thức', cmd: '\\text{...}', latex: '\\text{#?}' },
  ],
  greek: [
    { preview: '\\alpha', name: 'Alpha', cmd: '\\alpha', latex: '\\alpha' },
    { preview: '\\beta', name: 'Beta', cmd: '\\beta', latex: '\\beta' },
    { preview: '\\gamma', name: 'Gamma', cmd: '\\gamma', latex: '\\gamma' },
    { preview: '\\Delta', name: 'Delta', cmd: '\\Delta', latex: '\\Delta' },
    { preview: '\\theta', name: 'Theta', cmd: '\\theta', latex: '\\theta' },
    { preview: '\\lambda', name: 'Lambda', cmd: '\\lambda', latex: '\\lambda' },
    { preview: '\\pi', name: 'Pi', cmd: '\\pi', latex: '\\pi' },
    { preview: '\\sigma', name: 'Sigma', cmd: '\\sigma', latex: '\\sigma' },
    { preview: '\\omega', name: 'Omega', cmd: '\\omega', latex: '\\omega' },
    { preview: '\\le', name: 'Nhỏ hơn hoặc bằng', cmd: '\\le', latex: '\\le' },
    { preview: '\\ge', name: 'Lớn hơn hoặc bằng', cmd: '\\ge', latex: '\\ge' },
    { preview: '\\ne', name: 'Khác', cmd: '\\ne', latex: '\\ne' },
    { preview: '\\approx', name: 'Xấp xỉ', cmd: '\\approx', latex: '\\approx' },
    { preview: '\\Rightarrow', name: 'Suy ra', cmd: '\\Rightarrow', latex: '\\Rightarrow' },
    { preview: '\\Leftrightarrow', name: 'Tương đương', cmd: '\\Leftrightarrow', latex: '\\Leftrightarrow' },
    { preview: '\\in', name: 'Thuộc', cmd: '\\in', latex: '\\in' },
    { preview: '\\forall', name: 'Với mọi', cmd: '\\forall', latex: '\\forall' },
    { preview: '\\exists', name: 'Tồn tại', cmd: '\\exists', latex: '\\exists' },
    { preview: '\\mathbb{R}', name: 'Tập số thực', cmd: '\\mathbb{R}', latex: '\\mathbb{R}' },
  ],
};

export function initToolbars({ editor, suggestionBox, onPillAction, notify }) {
  const textToolbar = document.getElementById('text-toolbar');
  const blockSelect = document.getElementById('block-format-select');
  const cmdButtons = new Map();
  textToolbar.querySelectorAll('[data-cmd]').forEach((btn) => {
    cmdButtons.set(btn.dataset.cmd, btn);
  });

  // 1. Rich-text formatting buttons (routes Bold/Italic to active <math-field> when inside math)
  textToolbar.querySelectorAll('[data-cmd]').forEach((btn) => {
    btn.addEventListener('mousedown', (ev) => ev.preventDefault());
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.cmd;

      if (cmd === 'undo') {
        editor.undo();
        syncToolbarState();
        return;
      }
      if (cmd === 'redo') {
        editor.redo();
        syncToolbarState();
        return;
      }

      const mf = editor.activeMathField;

      if (mf && editor.el.contains(mf) && (cmd === 'bold' || cmd === 'italic')) {
        applyMathStyle(mf, cmd);
        editor.recordSnapshot(true);
        editor.options.onChange?.();
        syncToolbarState();
        return;
      }

      editor.el.focus();
      document.execCommand(cmd, false, null);
      editor.recordSnapshot(true);
      editor.options.onChange?.();
      syncToolbarState();
    });
  });

  // Block format select (P / H1 / H2 / H3)
  blockSelect.addEventListener('change', () => {
    editor.el.focus();
    document.execCommand('formatBlock', false, blockSelect.value);
    editor.options.onChange?.();
    syncToolbarState();
  });

  // 1b. Toolbar Active State Synchronization (Prose & Math)
  const pillGridControls = document.getElementById('pill-grid-controls');
  const pillClearColor = document.getElementById('pill-btn-clear-color');

  function setBtnActive(cmd, active) {
    const btn = cmdButtons.get(cmd);
    if (btn) btn.classList.toggle('active', Boolean(active));
  }

  function syncToolbarState() {
    const mf = editor.activeMathField;
    if (mf && editor.el.contains(mf)) {
      const state = getMathSelectionFormatState(mf);
      setBtnActive('bold', state.isBold);
      setBtnActive('italic', state.isItalic);
      setBtnActive('underline', false);
      setBtnActive('insertUnorderedList', false);
      setBtnActive('insertOrderedList', false);
      setBtnActive('justifyLeft', false);
      setBtnActive('justifyCenter', false);
      setBtnActive('justifyRight', false);

      // Show/hide +Hàng / -Hàng / +Cột / -Cột on floating pill
      if (pillGridControls) {
        pillGridControls.classList.toggle('hidden', !state.isMatrixOrGrid);
      }
      pillClearColor.classList.toggle('hidden', !hasMathColor(editor.activeMathField));
      return;
    }

    // Prose mode state synchronization
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editor.el.contains(sel.anchorNode)) {
      ['bold', 'italic', 'underline', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight']
        .forEach((c) => setBtnActive(c, false));
      return;
    }

    ['bold', 'italic', 'underline', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight']
      .forEach((cmd) => {
        try {
          setBtnActive(cmd, document.queryCommandState(cmd));
        } catch {
          setBtnActive(cmd, false);
        }
      });

    // Sync Heading dropdown
    const anchorEl = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    const heading = anchorEl?.closest?.('h1, h2, h3');
    blockSelect.value = heading ? heading.tagName : 'P';
  }

  document.addEventListener('selectionchange', syncToolbarState);
  editor.el.addEventListener('keyup', syncToolbarState);
  editor.el.addEventListener('mouseup', syncToolbarState);
  editor.el.addEventListener('focusin', syncToolbarState);

  // 1c. Unified Text Color & Background Highlight Pickers
  const btnText = document.getElementById('btn-text-color');
  const btnBg = document.getElementById('btn-bg-color');
  const popoverText = document.getElementById('popover-text-color');
  const popoverBg = document.getElementById('popover-bg-color');
  const indicatorText = document.getElementById('indicator-text-color');
  const indicatorBg = document.getElementById('indicator-bg-color');
  const customTextInput = document.getElementById('custom-text-color');
  const customBgInput = document.getElementById('custom-bg-color');

  let savedMathTarget = null;
  let savedMathSelection = null;

  function captureContext() {
    if (editor.activeMathField && editor.el.contains(editor.activeMathField)) {
      savedMathTarget = editor.activeMathField;
      try {
        savedMathSelection = editor.activeMathField.selection;
      } catch {
        savedMathSelection = null;
      }
    } else {
      savedMathTarget = null;
      savedMathSelection = null;
    }
  }

  // Chrome resets a color by writing `color: inherit`; remove it, and the <span> if nothing is left
  function dropInheritedColor() {
    const sel = window.getSelection();
    if (!sel.rangeCount || sel.isCollapsed) return; // collapsed: it is the style of the next typed text
    const { startContainer, startOffset, endContainer, endOffset } = sel.getRangeAt(0);
    if (startContainer.nodeType !== 3 || endContainer.nodeType !== 3) return;
    editor.el.querySelectorAll('[style*="color"]').forEach((el) => {
      if (el.style.color !== 'inherit') return;
      el.style.removeProperty('color');
      if (!el.getAttribute('style')) el.removeAttribute('style');
      if (el.tagName === 'SPAN' && !el.attributes.length) el.replaceWith(...el.childNodes);
    });
    sel.setBaseAndExtent(startContainer, startOffset, endContainer, endOffset);
  }

  function applyColor(kind, color) {
    const mf = (editor.activeMathField && editor.el.contains(editor.activeMathField))
      ? editor.activeMathField
      : (savedMathTarget && editor.el.contains(savedMathTarget) ? savedMathTarget : null);

    if (mf) {
      mf.focus();
      if (savedMathSelection) {
        try { mf.selection = savedMathSelection; } catch { /* ignore */ }
      }
      const type = kind === 'fg' ? 'color' : 'backgroundColor';
      if (color) applyMathStyle(mf, type, color);
      else editor.clearMathColors([type]);
      editor.options.onChange?.();
      syncCodePanelFromMath(mf);
    } else {
      editor._restoreOrCreateRange();
      try { document.execCommand('styleWithCSS', false, true); } catch { /* ignore */ }
      if (kind === 'fg') {
        document.execCommand('foreColor', false, color || 'inherit');
        if (!color) dropInheritedColor();
      } else {
        document.execCommand('hiliteColor', false, color || 'transparent');
      }
      document.execCommand('styleWithCSS', false, false); // bold & co. as tags, which the exporters read
      editor.options.onChange?.();
    }

    if (color) setCurrentColor(kind, color);
    syncToolbarState();
  }

  // The color the quick button applies
  const currentColor = {};

  function setCurrentColor(kind, color) {
    currentColor[kind] = color;
    const [indicator, input, btn, label, hotkey] = kind === 'fg'
      ? [indicatorText, customTextInput, btnText, 'Tô màu chữ', 'Alt+C']
      : [indicatorBg, customBgInput, btnBg, 'Tô màu nền', 'Alt+H'];
    indicator.style.background = color;
    input.value = cssColorToHex(color);
    btn.title = `${label}: ${color} (${hotkey} — văn bản & công thức)`;
  }

  function buildSwatches(kind, colors) {
    const popoverEl = kind === 'fg' ? popoverText : popoverBg;
    popoverEl.querySelector('.color-grid').replaceChildren(...colors.map((color) => {
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = 'color-swatch';
      swatch.style.background = color;
      swatch.title = color;
      swatch.setAttribute('aria-label', color);
      swatch.addEventListener('mousedown', (ev) => ev.preventDefault());
      swatch.addEventListener('click', () => {
        applyColor(kind, color);
        popoverEl.classList.add('hidden');
      });
      return swatch;
    }));
  }

  // Colors written as names (red) or codes (#dc2626); each way has its own palette
  const nameToggles = document.querySelectorAll('[data-color-names]');
  function useColorNames(on) {
    const palette = on ? 'names' : 'codes';
    buildSwatches('fg', TEXT_COLORS[palette]);
    buildSwatches('bg', BG_COLORS[palette]);
    setCurrentColor('fg', on ? 'red' : '#dc2626');
    setCurrentColor('bg', BG_COLORS[palette][0]);
    nameToggles.forEach((box) => { box.checked = on; });
  }
  useColorNames(localStorage.getItem(COLOR_NAMES_KEY) === 'true');
  nameToggles.forEach((box) => {
    box.closest('label').addEventListener('mousedown', (ev) => ev.preventDefault()); // keep the caret where it is
    box.addEventListener('change', () => {
      localStorage.setItem(COLOR_NAMES_KEY, String(box.checked));
      useColorNames(box.checked);
    });
  });

  function applyCurrentColor(kind) {
    captureContext();
    popoverText.classList.add('hidden');
    popoverBg.classList.add('hidden');
    applyColor(kind, currentColor[kind]);
    editor.recordSnapshot(true);
    if (editor.activeMathWrapper) positionPill(editor.activeMathWrapper);
  }

  function bindColorButton(kind, btn, listBtn, popoverEl, otherPopoverEl) {
    [btn, listBtn].forEach((el) => el.addEventListener('mousedown', (ev) => ev.preventDefault()));
    btn.addEventListener('click', () => applyCurrentColor(kind));
    listBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      captureContext();
      otherPopoverEl.classList.add('hidden');
      popoverEl.classList.toggle('hidden');
      popoverEl.style.left = '0';
      popoverEl.style.left = `${Math.min(0, window.innerWidth - 10 - popoverEl.getBoundingClientRect().right)}px`;
    });
  }

  bindColorButton('fg', btnText, document.getElementById('btn-text-color-list'), popoverText, popoverBg);
  bindColorButton('bg', btnBg, document.getElementById('btn-bg-color-list'), popoverBg, popoverText);

  initFormatPainter({
    editor,
    button: document.getElementById('btn-format-painter'),
    notify,
    onApplied: () => {
      syncToolbarState();
      if (editor.activeMathField) syncCodePanelFromMath(editor.activeMathField);
    },
  });

  document.querySelectorAll('[data-reset-color]').forEach((btn) => {
    btn.addEventListener('mousedown', (ev) => ev.preventDefault());
    btn.addEventListener('click', () => {
      applyColor(btn.dataset.resetColor, null);
      popoverText.classList.add('hidden');
      popoverBg.classList.add('hidden');
    });
  });

  customTextInput.addEventListener('mousedown', () => captureContext());
  customTextInput.addEventListener('input', () => applyColor('fg', customTextInput.value));
  customTextInput.addEventListener('change', () => popoverText.classList.add('hidden'));

  customBgInput.addEventListener('mousedown', () => captureContext());
  customBgInput.addEventListener('input', () => applyColor('bg', customBgInput.value));
  customBgInput.addEventListener('change', () => popoverBg.classList.add('hidden'));

  // Toggle Context Floating Pill (persisted in localStorage, default ON)
  const btnToggleContextBar = document.getElementById('btn-toggle-contextbar');
  let contextBarEnabled = localStorage.getItem(CONTEXT_BAR_KEY) !== 'false';
  btnToggleContextBar.classList.toggle('active', contextBarEnabled);

  btnToggleContextBar.addEventListener('mousedown', (ev) => ev.preventDefault());
  btnToggleContextBar.addEventListener('click', () => {
    contextBarEnabled = !contextBarEnabled;
    localStorage.setItem(CONTEXT_BAR_KEY, String(contextBarEnabled));
    btnToggleContextBar.classList.toggle('active', contextBarEnabled);
    if (!contextBarEnabled) {
      pill.classList.add('hidden');
    } else if (editor.activeMathWrapper) {
      positionPill(editor.activeMathWrapper);
    }
  });

  // Toggle Quick Math Toolbar
  const mathToolbar = document.getElementById('math-toolbar');
  const btnToggleMathbar = document.getElementById('btn-toggle-mathbar');
  btnToggleMathbar.addEventListener('click', () => {
    const collapsed = mathToolbar.classList.toggle('collapsed');
    btnToggleMathbar.classList.toggle('active', !collapsed);
  });

  // 2. Interactive Matrix / Multi-Row & Multi-Col Grid Picker
  const matrixPicker = document.getElementById('matrix-picker-popover');
  const matrixGridEl = document.getElementById('matrix-grid');
  const matrixDimEl = document.getElementById('matrix-picker-dim');
  const matrixRowsInput = document.getElementById('matrix-rows-input');
  const matrixColsInput = document.getElementById('matrix-cols-input');
  const btnInsertCustomMatrix = document.getElementById('btn-insert-custom-matrix');

  let selectedMatrixEnv = 'bmatrix';
  let hoverRows = 3;
  let hoverCols = 3;

  function updateGridHighlight(r, c) {
    hoverRows = r;
    hoverCols = c;
    matrixDimEl.textContent = `${r} × ${c}`;
    matrixRowsInput.value = r;
    matrixColsInput.value = c;
    matrixGridEl.querySelectorAll('.matrix-cell').forEach((cell) => {
      const cr = Number(cell.dataset.r);
      const cc = Number(cell.dataset.c);
      cell.classList.toggle('highlighted', cr <= r && cc <= c);
    });
  }

  function insertSelectedGrid(rows, cols) {
    const latex = buildGridLatex(selectedMatrixEnv, rows, cols);
    matrixPicker.classList.add('hidden');
    const preferredMode = (rows >= 3 || selectedMatrixEnv === 'aligned' || selectedMatrixEnv === 'cases') ? 'block' : 'inline';
    editor.insertLatex(latex, preferredMode);
  }

  // Build 6x6 hover grid
  matrixGridEl.innerHTML = '';
  for (let r = 1; r <= 6; r++) {
    for (let c = 1; c <= 6; c++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'matrix-cell';
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      cell.title = `${r} hàng × ${c} cột`;
      cell.addEventListener('mouseenter', () => updateGridHighlight(r, c));
      cell.addEventListener('mousedown', (ev) => ev.preventDefault());
      cell.addEventListener('click', () => insertSelectedGrid(r, c));
      matrixGridEl.appendChild(cell);
    }
  }
  updateGridHighlight(3, 3);

  document.getElementById('matrix-type-tabs').querySelectorAll('.matrix-type-btn').forEach((btn) => {
    btn.addEventListener('mousedown', (ev) => ev.preventDefault());
    btn.addEventListener('click', () => {
      document.querySelectorAll('.matrix-type-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMatrixEnv = btn.dataset.env;
    });
  });

  btnInsertCustomMatrix.addEventListener('mousedown', (ev) => ev.preventDefault());
  btnInsertCustomMatrix.addEventListener('click', () => {
    insertSelectedGrid(matrixRowsInput.value, matrixColsInput.value);
  });

  function openMatrixPicker(anchorBtn) {
    const rect = anchorBtn.getBoundingClientRect();
    matrixPicker.classList.remove('hidden');
    const pickerW = matrixPicker.offsetWidth || 280;
    let left = rect.left;
    if (left + pickerW > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - pickerW - 12);
    }
    matrixPicker.style.left = `${Math.round(left)}px`;
    matrixPicker.style.top = `${Math.round(rect.bottom + 6)}px`;
  }

  // 3. Quick Math Palette Tabs, Rendered Math Buttons & Rich Code Tooltip
  const tabsEl = document.getElementById('math-tabs');
  const paletteEl = document.getElementById('math-palette');
  const mathTooltip = document.getElementById('math-tooltip');

  function showMathTooltip(btn, name, cmd) {
    mathTooltip.innerHTML = '';
    const labelSpan = document.createElement('span');
    labelSpan.className = 'math-tooltip-label';
    labelSpan.textContent = name;
    mathTooltip.appendChild(labelSpan);

    if (cmd) {
      const codeEl = document.createElement('code');
      codeEl.className = 'math-tooltip-code';
      codeEl.textContent = cmd;
      mathTooltip.appendChild(codeEl);
    }

    mathTooltip.classList.remove('hidden');
    const rect = btn.getBoundingClientRect();
    const tipW = mathTooltip.offsetWidth || 160;
    const tipH = mathTooltip.offsetHeight || 28;

    let left = rect.left + (rect.width - tipW) / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - tipW - 8));
    let top = rect.bottom + 7;
    if (top + tipH > window.innerHeight - 8) {
      top = Math.max(8, rect.top - tipH - 7);
    }

    mathTooltip.style.left = `${Math.round(left)}px`;
    mathTooltip.style.top = `${Math.round(top)}px`;
  }

  function hideMathTooltip() {
    mathTooltip.classList.add('hidden');
  }

  function renderPalette(groupName) {
    hideMathTooltip();
    const items = PALETTE_GROUPS[groupName] || PALETTE_GROUPS.basic;
    paletteEl.innerHTML = '';
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', `${item.name} ${item.cmd || ''}`.trim());

      btn.addEventListener('mouseenter', () => showMathTooltip(btn, item.name, item.cmd));
      btn.addEventListener('mouseleave', hideMathTooltip);
      btn.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        hideMathTooltip();
      });

      if (item.isMatrixPicker) {
        btn.className = 'palette-btn palette-btn-accent';
        btn.id = 'btn-open-matrix-picker';
        btn.textContent = item.label;
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (matrixPicker.classList.contains('hidden')) {
            openMatrixPicker(btn);
          } else {
            matrixPicker.classList.add('hidden');
          }
        });
      } else {
        btn.className = 'palette-btn';
        btn.innerHTML = renderStaticMath(item.preview);
        btn.addEventListener('click', () => {
          editor.insertLatex(item.latex, 'inline');
        });
      }
      paletteEl.appendChild(btn);
    }
  }

  tabsEl.querySelectorAll('.math-tab').forEach((tab) => {
    tab.addEventListener('mousedown', (ev) => ev.preventDefault());
    tab.addEventListener('click', () => {
      tabsEl.querySelectorAll('.math-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      renderPalette(tab.dataset.group);
    });
  });

  renderPalette('basic');

  // 4. Floating Math Action Pill & Live 2-Way `<>` LaTeX Code Panel
  const pill = document.getElementById('math-pill');
  const pillCodeBtn = document.getElementById('pill-btn-code');
  const pillMore = document.getElementById('pill-more');
  const pillMoreBtn = document.getElementById('pill-btn-more');
  const scrollContainer = document.getElementById('editor-scroll');
  const codePanel = document.getElementById('math-code-panel');
  const codeInput = document.getElementById('math-code-input');
  const btnCloseCode = document.getElementById('btn-close-math-code');

  let codePanelTargetMf = null;
  let codePanelTargetWrapper = null;
  let isSyncingCode = false;

  pill.addEventListener('mousedown', (ev) => ev.preventDefault());
  pill.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setPillMenu(false);
      onPillAction?.(btn.dataset.action);
    });
  });

  function setPillMenu(open) {
    pillMore.classList.toggle('open', open);
    pillMoreBtn.setAttribute('aria-expanded', String(open));
  }
  pillMoreBtn.addEventListener('click', () => setPillMenu(!pillMore.classList.contains('open')));

  function positionCodePanel(wrapper, offset = 0) {
    if (!wrapper || codePanel.classList.contains('hidden')) return;
    const rect = wrapper.getBoundingClientRect();
    const panelW = codePanel.offsetWidth || 440;
    const panelH = codePanel.offsetHeight || 110;

    let left = rect.left + (rect.width - panelW) / 2;
    left = Math.max(12, Math.min(left, window.innerWidth - panelW - 12));

    let top = rect.bottom + 10 + offset;
    if (top + panelH > window.innerHeight - 12) {
      top = Math.max(60, rect.top - panelH - 44);
    }

    codePanel.style.left = `${Math.round(left)}px`;
    codePanel.style.top = `${Math.round(top)}px`;
  }

  function openCodePanel(mf, wrapper) {
    if (!mf || !wrapper) return;
    codePanelTargetMf = mf;
    codePanelTargetWrapper = wrapper;
    codeInput.value = mf.value || '';
    codePanel.classList.remove('hidden');
    pillCodeBtn.classList.add('active');
    positionPill(wrapper);
    requestAnimationFrame(() => codeInput.focus());
  }

  function closeCodePanel(refocusMf = false) {
    if (codePanel.classList.contains('hidden')) return;
    const target = codePanelTargetMf;
    codeInput.blur(); // before hiding, or MathLive's focus() below is dropped
    codePanel.classList.add('hidden');
    pillCodeBtn.classList.remove('active');
    codePanelTargetMf = null;
    codePanelTargetWrapper = null;
    if (refocusMf && target && editor.el.contains(target)) {
      target.focus();
    }
  }

  function toggleCodePanel(mf, wrapper) {
    if (!codePanel.classList.contains('hidden') && codePanelTargetMf === mf) {
      closeCodePanel(true);
    } else {
      openCodePanel(mf, wrapper);
    }
  }

  function syncCodePanelFromMath(mf) {
    if (isSyncingCode) return;
    if (!codePanel.classList.contains('hidden') && codePanelTargetMf === mf) {
      if (document.activeElement !== codeInput) {
        codeInput.value = mf.value || '';
      }
    }
  }

  codeInput.addEventListener('input', () => {
    if (!codePanelTargetMf || !editor.el.contains(codePanelTargetMf)) return;
    isSyncingCode = true;
    try {
      codePanelTargetMf.value = codeInput.value;
      editor.options.onChange?.();
    } finally {
      isSyncingCode = false;
    }
  });

  codeInput.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' || ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'e')) {
      ev.preventDefault();
      closeCodePanel(true);
    }
  });

  btnCloseCode.addEventListener('click', () => closeCodePanel(true));

  function positionPill(wrapper) {
    if (!wrapper) {
      pill.classList.add('hidden');
      return;
    }

    const rect = wrapper.getBoundingClientRect();
    const view = scrollContainer.getBoundingClientRect();
    const inView = rect.bottom > view.top && rect.top < view.bottom;
    let pillBelow = false;

    if (contextBarEnabled) {
      pill.classList.remove('hidden');
      pill.style.visibility = inView ? '' : 'hidden';
      const pillW = pill.offsetWidth || 260;
      const pillH = pill.offsetHeight || 32;
      const left = Math.max(10, Math.min(rect.left + (rect.width - pillW) / 2, window.innerWidth - pillW - 10));

      // Above the formula, or below it when that would cover the toolbar
      let top = rect.top - pillH - 8;
      if (top < view.top + 4) {
        pillBelow = true;
        top = Math.min(rect.bottom + 8, view.bottom - pillH - 8);
      }
      pill.style.left = `${Math.round(left)}px`;
      pill.style.top = `${Math.round(top)}px`;
      pillMore.classList.toggle('opens-up', top + pillH + 170 > window.innerHeight);
    } else {
      pill.classList.add('hidden');
    }

    // Keep the code panel aligned too (it can be open with the context bar switched off)
    if (codePanelTargetWrapper === wrapper) positionCodePanel(wrapper, pillBelow ? pill.offsetHeight + 8 : 0);
  }

  function hidePill() {
    setPillMenu(false);
    pill.classList.add('hidden');
    closeCodePanel(false);
  }

  // Close popovers on outside click
  document.addEventListener('mousedown', (ev) => {
    if (!ev.target.closest('#pill-more')) setPillMenu(false);
    if (!ev.target.closest('#wrap-text-color')) popoverText.classList.add('hidden');
    if (!ev.target.closest('#wrap-bg-color')) popoverBg.classList.add('hidden');
    if (!ev.target.closest('#matrix-picker-popover') && !ev.target.closest('#btn-open-matrix-picker')) {
      matrixPicker.classList.add('hidden');
    }
  });

  // Reposition pill & code panel on scroll/resize
  const syncFloatingPositions = () => {
    if (editor.activeMathWrapper) positionPill(editor.activeMathWrapper);
  };
  scrollContainer.addEventListener('scroll', syncFloatingPositions, { passive: true });
  window.addEventListener('resize', syncFloatingPositions, { passive: true });

  return {
    positionPill,
    hidePill,
    syncToolbarState,
    toggleCodePanel,
    syncCodePanelFromMath,
    closeCodePanel,
    applyCurrentColor,
  };
}
