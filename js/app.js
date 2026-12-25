/**
 * MathPad — Main Application Entry Point
 */

import { blockBrowserUi } from './browser-guard.js?v=16';
import { initMathEngine, executeGridAction } from './math-engine.js?v=16';
import { MathDocumentEditor } from './editor.js?v=16';
import { SuggestionBox } from './suggestion.js?v=16';
import { initToolbars } from './toolbar.js?v=16';
import { DocumentStore } from './storage.js?v=16';
import {
  domToLatex,
  domToMarkdown,
  downloadFile,
  sanitizeFilename,
  renderLatexToSvgString,
  renderLatexToPngBlob,
} from './exporter.js?v=16';
import { hasEmptySlot, toPortableLatex } from './latex-normalize.js?v=16';

const THEME_KEY = 'mathpad_theme_v1';
const ZOOM_KEY = 'mathpad_zoom_v1';
const ZOOM_STEPS = [0.75, 0.9, 1, 1.15, 1.25, 1.5, 1.75, 2];

// Initialize MathLive engine settings immediately
initMathEngine();

const store = new DocumentStore();

// DOM references
const editorEl = document.getElementById('editor');
const titleInput = document.getElementById('doc-title-input');
const saveStatus = document.getElementById('save-status');
const sidebarEl = document.getElementById('sidebar');
const docListEl = document.getElementById('doc-list');
const docSearchInput = document.getElementById('doc-search-input');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(message, duration = 2400) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), duration);
}

/* ---------- Theme (Light / Dark) ---------- */

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
}

const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
applyTheme(savedTheme);

document.getElementById('btn-theme').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
});

/* ---------- Document Zoom (75% - 200%) ---------- */

const zoomSelect = document.getElementById('zoom-select');
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');

let currentZoom = parseFloat(localStorage.getItem(ZOOM_KEY)) || 1;
if (!ZOOM_STEPS.includes(currentZoom)) currentZoom = 1;

function applyZoom(level, announce = false) {
  currentZoom = Math.max(ZOOM_STEPS[0], Math.min(ZOOM_STEPS[ZOOM_STEPS.length - 1], level));
  document.documentElement.style.setProperty('--doc-zoom', String(currentZoom));
  zoomSelect.value = String(currentZoom);
  localStorage.setItem(ZOOM_KEY, String(currentZoom));
  if (announce) {
    showToast(`Thu phóng tài liệu: ${Math.round(currentZoom * 100)}%`);
  }
}

function stepZoom(delta) {
  const idx = ZOOM_STEPS.indexOf(currentZoom);
  const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, (idx === -1 ? 2 : idx) + delta));
  applyZoom(ZOOM_STEPS[nextIdx], true);
}

applyZoom(currentZoom, false);

zoomSelect.addEventListener('change', () => {
  applyZoom(parseFloat(zoomSelect.value) || 1, true);
});
btnZoomIn.addEventListener('click', () => stepZoom(1));
btnZoomOut.addEventListener('click', () => stepZoom(-1));

/* ---------- Auto-save (Debounced) ---------- */

let saveTimer = null;
let isDirty = false;

function setSaveStatus(text, failed = false) {
  saveStatus.textContent = text;
  saveStatus.classList.toggle('save-status-error', failed);
}

function currentDraft() {
  return {
    title: titleInput.value.trim() || 'Tài liệu chưa đặt tên',
    content: editor.serialize(),
  };
}

function scheduleSave() {
  isDirty = true;
  setSaveStatus('Đang lưu...');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 300);
}

/** Save pending edits now. Returns false (edits stay pending) when the browser refuses. */
function flushSave() {
  clearTimeout(saveTimer);
  if (!isDirty) return true;
  try {
    const { doc, conflict } = store.updateActive(currentDraft());
    isDirty = false;
    setSaveStatus('Đã lưu');
    if (conflict) {
      titleInput.value = doc.title;
      showToast('Tài liệu này vừa được sửa ở tab khác. Bản của bạn được lưu riêng.', 6000);
    }
    renderDocList();
    return true;
  } catch (err) {
    setSaveStatus('⚠ Chưa lưu được', true);
    showToast(err.message, 6000);
    return false;
  }
}

function tryStore(action) {
  try {
    action();
  } catch (err) {
    showToast(err.message, 6000);
  }
}

/* ---------- Suggestion Box & Editor ---------- */

let toolbarApi = null;

const suggestionBox = new SuggestionBox(
  document.getElementById('suggestion-box'),
  document.getElementById('suggestion-input'),
  document.getElementById('suggestion-list'),
  (latex, targetMathField) => {
    if (targetMathField && editor.el.contains(targetMathField)) {
      editor.activeMathField = targetMathField;
    }
    editor.insertLatex(latex, 'inline');
  },
  () => editor.restoreCaret()
);

const editor = new MathDocumentEditor(editorEl, {
  onChange: () => scheduleSave(),
  onOpenSuggestion: (mf) => {
    suggestionBox.open(mf);
  },
  onCopyLatex: async (mf) => {
    if (!mf) return;
    await copyText(toPortableLatex(mf.value), `Đã copy mã LaTeX!${slotNote(mf.value)}`);
  },
  onToggleCode: (mf, wrapper) => {
    toolbarApi?.toggleCodePanel(mf, wrapper);
  },
  onMathSelectionChange: (mf, wrapper) => {
    toolbarApi?.syncToolbarState();
    toolbarApi?.syncCodePanelFromMath(mf);
    if (wrapper) toolbarApi?.positionPill(wrapper);
  },
  onMathFocus: (mf, wrapper) => {
    toolbarApi?.syncToolbarState();
    toolbarApi?.positionPill(wrapper);
  },
  onMathBlur: () => {
    toolbarApi?.hidePill();
    toolbarApi?.syncToolbarState();
  },
});

toolbarApi = initToolbars({
  editor,
  notify: (message) => showToast(message),
  suggestionBox,
  onPillAction: async (action) => {
    const mf = editor.activeMathField;
    const wrapper = editor.activeMathWrapper;
    if (!mf || !wrapper) return;

    const latex = (mf.value || '').trim();

    if (action === 'toggle-code') {
      toolbarApi?.toggleCodePanel(mf, wrapper);
      return;
    }

    if (action === 'add-row' || action === 'remove-row' || action === 'add-col' || action === 'remove-col') {
      executeGridAction(mf, action);
      scheduleSave();
      toolbarApi?.syncCodePanelFromMath(mf);
      toolbarApi?.positionPill(wrapper);
      return;
    }

    if (action === 'clear-color') {
      clearFormulaColors();
      return;
    }

    if (action === 'copy-latex') {
      await copyText(toPortableLatex(latex), `Đã copy mã LaTeX!${slotNote(latex)}`);
    } else if (action === 'toggle-mode') {
      editor.toggleMathMode(wrapper);
    } else if (action === 'delete') {
      editor.removeMathNode(wrapper);
    } else if (action === 'export-svg') {
      if (!latex) return showToast('Công thức đang trống.');
      try {
        showToast('Đang tạo file SVG...');
        const svg = await renderLatexToSvgString(latex);
        downloadFile(svg, 'formula.svg', 'image/svg+xml;charset=utf-8');
        showToast(`Đã tải xuống formula.svg${slotNote(latex)}`);
      } catch (err) {
        showToast(err.message || 'Lỗi khi xuất SVG.');
      }
    } else if (action === 'export-png') {
      if (!latex) return showToast('Công thức đang trống.');
      try {
        showToast('Đang tạo ảnh PNG...');
        const blob = await renderLatexToPngBlob(latex, 3);
        downloadFile(blob, 'formula.png', 'image/png');
        showToast(`Đã tải xuống formula.png${slotNote(latex)}`);
      } catch (err) {
        showToast(err.message || 'Lỗi khi xuất PNG.');
      }
    } else if (action === 'copy-png') {
      if (!latex) return showToast('Công thức đang trống.');
      try {
        showToast('Đang tạo ảnh PNG...');
        const blob = await renderLatexToPngBlob(latex, 3);
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          showToast(`Đã copy ảnh PNG vào Clipboard!${slotNote(latex)}`);
        } else {
          downloadFile(blob, 'formula.png', 'image/png');
          showToast('Trình duyệt không hỗ trợ copy ảnh, đã tải file PNG.');
        }
      } catch (err) {
        showToast(err.message || 'Không thể copy ảnh PNG.');
      }
    }
  },
});

// Empty slots are exported as nothing at all, so say that some are left
function slotNote(latex) {
  return hasEmptySlot(latex) ? ' Lưu ý: công thức còn ô trống.' : '';
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    showToast('Không thể truy cập Clipboard.');
  }
}

/* ---------- Sidebar & Document Management ---------- */

function formatRelativeTime(ts) {
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  return new Date(ts).toLocaleDateString('vi-VN');
}

function loadActiveDocument() {
  const doc = store.getActive();
  if (!doc) return;
  titleInput.value = doc.title;
  clearTimeout(saveTimer);
  isDirty = false;
  editor.load(doc.content);
  setSaveStatus('Đã lưu');
  renderDocList();
}

function renderDocList() {
  const docs = store.getAll(docSearchInput.value);
  const activeId = store.activeId;
  docListEl.innerHTML = '';

  for (const doc of docs) {
    const li = document.createElement('li');
    li.className = `doc-item${doc.id === activeId ? ' active' : ''}`;
    li.innerHTML = `
      <div class="doc-item-info">
        <div class="doc-item-title"></div>
        <div class="doc-item-meta">${formatRelativeTime(doc.updatedAt)}</div>
      </div>
      <div class="doc-item-actions">
        <button class="doc-action-btn" data-doc-action="duplicate" title="Nhân bản">⧉</button>
        <button class="doc-action-btn danger" data-doc-action="delete" title="Xóa">✕</button>
      </div>
    `;
    li.querySelector('.doc-item-title').textContent = doc.title || 'Tài liệu chưa đặt tên';

    li.addEventListener('click', (ev) => {
      const actionBtn = ev.target.closest('[data-doc-action]');
      if (actionBtn) {
        ev.stopPropagation();
        const act = actionBtn.dataset.docAction;
        if (act === 'duplicate') {
          if (!flushSave()) return;
          tryStore(() => {
            store.duplicate(doc.id);
            loadActiveDocument();
            showToast('Đã nhân bản tài liệu.');
          });
        } else if (act === 'delete') {
          if (confirm(`Xóa tài liệu "${doc.title}"?`)) {
            // No flush first: deleting must stay possible when storage is full
            const wasActive = doc.id === store.activeId;
            tryStore(() => {
              store.remove(doc.id);
              if (wasActive) loadActiveDocument();
              else if (flushSave()) renderDocList();
              showToast('Đã xóa tài liệu.');
            });
          }
        }
        return;
      }

      if (doc.id !== store.activeId) {
        // Flush current doc before switching
        if (!flushSave()) return;
        store.setActive(doc.id);
        loadActiveDocument();
        if (narrowScreen.matches) sidebarEl.classList.add('collapsed');
      }
    });

    docListEl.appendChild(li);
  }
}

// On a narrow screen the sidebar covers the page: start closed, and close once a document is picked
const narrowScreen = window.matchMedia('(max-width: 768px)');
if (narrowScreen.matches) sidebarEl.classList.add('collapsed');

document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
  sidebarEl.classList.toggle('collapsed');
});

document.getElementById('btn-new-doc').addEventListener('click', () => {
  if (!flushSave()) return;
  tryStore(() => {
    store.create('Tài liệu mới', '<p><br></p>');
    loadActiveDocument();
    if (narrowScreen.matches) sidebarEl.classList.add('collapsed');
    titleInput.select();
  });
});

docSearchInput.addEventListener('input', () => renderDocList());
titleInput.addEventListener('input', () => scheduleSave());

/* ---------- Export / Import Menu & Modals ---------- */

const exportDropdown = document.getElementById('export-dropdown');
const btnExportMenu = document.getElementById('btn-export-menu');
const exportModal = document.getElementById('export-modal');
const exportModalTitle = document.getElementById('export-modal-title');
const exportTextarea = document.getElementById('export-textarea');
const btnExportCopy = document.getElementById('btn-export-copy');
const btnExportDownload = document.getElementById('btn-export-download');
const jsonImportInput = document.getElementById('json-import-input');

let currentExportMeta = { filename: 'document.tex', mime: 'text/plain;charset=utf-8' };

btnExportMenu.addEventListener('click', (ev) => {
  ev.stopPropagation();
  exportDropdown.classList.toggle('open');
});

document.addEventListener('click', (ev) => {
  if (!exportDropdown.contains(ev.target)) {
    exportDropdown.classList.remove('open');
  }
});

document.getElementById('export-menu').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-export]');
  if (!btn) return;
  exportDropdown.classList.remove('open');

  const type = btn.dataset.export;
  const title = titleInput.value.trim() || 'document';
  const safeName = sanitizeFilename(title);

  if (type === 'latex') {
    exportModalTitle.textContent = 'Xuất mã LaTeX (.tex)';
    exportTextarea.value = domToLatex(editorEl, title);
    currentExportMeta = { filename: `${safeName}.tex`, mime: 'application/x-tex;charset=utf-8' };
    exportModal.classList.remove('hidden');
  } else if (type === 'markdown') {
    exportModalTitle.textContent = 'Xuất Markdown + LaTeX (.md)';
    exportTextarea.value = domToMarkdown(editorEl, title);
    currentExportMeta = { filename: `${safeName}.md`, mime: 'text/markdown;charset=utf-8' };
    exportModal.classList.remove('hidden');
  } else if (type === 'pdf') {
    window.print();
  } else if (type === 'json-doc') {
    downloadFile(store.exportSingleJson(currentDraft()), `${safeName}.json`, 'application/json');
    showToast('Đã lưu file .json');
  } else if (type === 'json-all') {
    downloadFile(store.exportAllJson(currentDraft()), 'mathpad-backup.json', 'application/json');
    showToast('Đã sao lưu toàn bộ tài liệu (.json)');
  } else if (type === 'json-import') {
    jsonImportInput.value = '';
    jsonImportInput.click();
  }
});

btnExportCopy.addEventListener('click', () => {
  copyText(exportTextarea.value, 'Đã copy toàn bộ nội dung!');
});

btnExportDownload.addEventListener('click', () => {
  downloadFile(exportTextarea.value, currentExportMeta.filename, currentExportMeta.mime);
  showToast(`Đã tải xuống ${currentExportMeta.filename}`);
});

jsonImportInput.addEventListener('change', async () => {
  const file = jsonImportInput.files?.[0];
  if (!file || !flushSave()) return;
  try {
    const text = await file.text();
    const { count } = store.importJson(text);
    loadActiveDocument();
    showToast(`Đã nhập thành công ${count} tài liệu!`);
  } catch (err) {
    showToast(err.message || 'Lỗi khi đọc file JSON.');
  }
});

/* ---------- Shortcuts Modal & Global Keys ---------- */

const shortcutsModal = document.getElementById('shortcuts-modal');
document.getElementById('btn-shortcuts').addEventListener('click', () => {
  shortcutsModal.classList.remove('hidden');
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.closeModal)?.classList.add('hidden');
  });
});

[exportModal, shortcutsModal].forEach((modal) => {
  modal.addEventListener('click', (ev) => {
    if (ev.target === modal) modal.classList.add('hidden');
  });
});

// Quick color hotkeys (Alt+C for text color, Alt+H for highlight) in capture phase
// so they work inside <math-field> Shadow DOM as well as prose
window.addEventListener('keydown', (ev) => {
  if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  const kind = ev.code === 'KeyC' ? 'fg' : ev.code === 'KeyH' ? 'bg' : null;
  if (!kind) return;
  if (ev.target.closest?.('input, textarea, select')) return;
  if (!editorEl.contains(ev.target)) return;

  ev.preventDefault();
  ev.stopPropagation();
  ev.stopImmediatePropagation();
  toolbarApi?.applyCurrentColor(kind);
}, { capture: true });

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    exportModal.classList.add('hidden');
    shortcutsModal.classList.add('hidden');
    exportDropdown.classList.remove('open');
  }
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 's') {
    ev.preventDefault();
    if (flushSave()) showToast('Đã lưu.');
  }
  if (ev.key === 'F1') {
    ev.preventDefault();
    shortcutsModal.classList.toggle('hidden');
  }
  // Ctrl+\ removes formula colors (in a text box it is left alone)
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key === '\\'
    && !ev.target.closest?.('input, textarea')) {
    ev.preventDefault();
    clearFormulaColors();
  }
  // Document zoom shortcuts: Ctrl + / Ctrl - / Ctrl 0
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey) {
    if (ev.key === '=' || ev.key === '+') {
      ev.preventDefault();
      stepZoom(1);
    } else if (ev.key === '-') {
      ev.preventDefault();
      stepZoom(-1);
    } else if (ev.key === '0') {
      ev.preventDefault();
      applyZoom(1, true);
    }
  }
});

blockBrowserUi();

function clearFormulaColors() {
  const cleared = editor.clearMathColors();
  if (cleared === null) {
    showToast('Đặt con trỏ trong công thức, hoặc bôi chọn đoạn có công thức.');
    return;
  }
  const mf = editor.activeMathField;
  if (mf) {
    mf.focus();
    toolbarApi?.syncToolbarState();
    toolbarApi?.syncCodePanelFromMath(mf);
    toolbarApi?.positionPill(editor.activeMathWrapper);
  }
  if (!cleared) showToast('Công thức không có màu để xóa.');
  else if (!mf) showToast(`Đã xóa màu ${cleared} công thức.`);
}

// Never leave with unsaved text; warn only if it could not be saved
window.addEventListener('pagehide', () => flushSave());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSave();
});
window.addEventListener('beforeunload', (ev) => {
  if (!flushSave()) ev.preventDefault();
});

// Another tab saved, added or deleted documents
window.addEventListener('storage', (ev) => {
  if (ev.key !== null && ev.key !== 'mathpad_docs_v1') return;
  const activeChanged = store.refresh();
  // With unsaved edits here, the next save keeps both versions instead
  if (activeChanged && !isDirty) loadActiveDocument();
  else renderDocList();
});

// Boot initial document
loadActiveDocument();
if (store.corruptBackupKey) {
  showToast(`Dữ liệu cũ bị hỏng. Bản gốc được giữ trong localStorage, khóa "${store.corruptBackupKey}".`, 12000);
}
