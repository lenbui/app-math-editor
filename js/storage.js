/**
 * Multi-document localStorage manager & JSON backup/restore
 */

const STORAGE_KEY = 'mathpad_docs_v1';
const ACTIVE_KEY = 'mathpad_active_doc_v1';

const WELCOME_CONTENT = `
<h1>Chào mừng đến với MathPad</h1>
<p>Gõ văn bản tự nhiên và bấm <strong>$</strong> để chèn công thức nội dòng như <span class="math-node math-node-inline" contenteditable="false" data-mode="inline" data-latex="f(x) = ax^2 + bx + c"></span>, hoặc bấm <strong>$$</strong> để tạo công thức khối căn giữa.</p>
<h2>1. Biến đổi &amp; Căn lề nhiều dòng</h2>
<p>Khi ở trong công thức, nhấn phím <strong>\\</strong> để mở hộp gợi ý lệnh (thử gõ <code>\\align</code>, <code>\\cases</code>, <code>\\mat2</code>, <code>\\dint</code>):</p>
<div class="math-node math-node-block" contenteditable="false" data-mode="block" data-latex="\\begin{aligned} (a+b)^2 &= a^2 + 2ab + b^2 \\\\ \\int_{0}^{\\pi} \\sin(x)\\,dx &= \\Big[-\\cos(x)\\Big]_{0}^{\\pi} = 2 \\end{aligned}"></div>
<h2>2. Hệ phương trình &amp; Ma trận</h2>
<p>Nhấn vào công thức bên dưới để chỉnh sửa trực tiếp hoặc dùng thanh nổi để <strong>Copy LaTeX</strong> / <strong>Xuất PNG, SVG</strong>:</p>
<div class="math-node math-node-block" contenteditable="false" data-mode="block" data-latex="\\begin{cases} x + 2y = 5 \\\\ 3x - y = 1 \\end{cases} \\iff \\begin{bmatrix} 1 & 2 \\\\ 3 & -1 \\end{bmatrix} \\begin{bmatrix} x \\\\ y \\end{bmatrix} = \\begin{bmatrix} 5 \\\\ 1 \\end{bmatrix}"></div>
<p>Mẹo nhanh: Dùng mũi tên <strong>← / →</strong> hoặc <strong>Esc</strong> để di chuyển mượt mà giữa công thức và văn bản. Nhấn nút <strong>?</strong> ở góc trên bên phải để xem toàn bộ phím tắt.</p>
`.trim();

function generateId() {
  return 'doc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

export class DocumentStore {
  constructor() {
    this.docs = this._loadAll();
    if (this.docs.length === 0) {
      const welcome = this._makeDoc('Hướng dẫn nhanh MathPad', WELCOME_CONTENT);
      this.docs = [welcome];
      this._saveAll();
      this.activeId = welcome.id;
    } else {
      const savedActive = localStorage.getItem(ACTIVE_KEY);
      this.activeId = this.docs.some((d) => d.id === savedActive) ? savedActive : this.docs[0].id;
    }
  }

  _makeDoc(title = 'Tài liệu mới', content = '<p><br></p>') {
    const now = Date.now();
    return {
      id: generateId(),
      title,
      content,
      createdAt: now,
      updatedAt: now,
    };
  }

  _loadAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _saveAll() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.docs));
    if (this.activeId) {
      localStorage.setItem(ACTIVE_KEY, this.activeId);
    }
  }

  getAll(filterQuery = '') {
    const q = filterQuery.trim().toLowerCase();
    const list = [...this.docs].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return list;
    return list.filter((d) => d.title.toLowerCase().includes(q));
  }

  getActive() {
    return this.docs.find((d) => d.id === this.activeId) || this.docs[0];
  }

  setActive(id) {
    if (this.docs.some((d) => d.id === id)) {
      this.activeId = id;
      localStorage.setItem(ACTIVE_KEY, id);
    }
    return this.getActive();
  }

  create(title = 'Tài liệu chưa đặt tên', content = '<p><br></p>') {
    const doc = this._makeDoc(title, content);
    this.docs.unshift(doc);
    this.activeId = doc.id;
    this._saveAll();
    return doc;
  }

  updateActive({ title, content }) {
    const doc = this.getActive();
    if (!doc) return null;
    if (typeof title === 'string') doc.title = title;
    if (typeof content === 'string') doc.content = content;
    doc.updatedAt = Date.now();
    this._saveAll();
    return doc;
  }

  duplicate(id) {
    const src = this.docs.find((d) => d.id === id);
    if (!src) return null;
    const copy = this._makeDoc(`${src.title} (Bản sao)`, src.content);
    this.docs.unshift(copy);
    this.activeId = copy.id;
    this._saveAll();
    return copy;
  }

  remove(id) {
    if (this.docs.length <= 1) {
      // Keep at least one blank document
      const fresh = this._makeDoc('Tài liệu chưa đặt tên', '<p><br></p>');
      this.docs = [fresh];
      this.activeId = fresh.id;
      this._saveAll();
      return fresh;
    }
    this.docs = this.docs.filter((d) => d.id !== id);
    if (this.activeId === id) {
      this.activeId = this.docs[0].id;
    }
    this._saveAll();
    return this.getActive();
  }

  exportSingleJson(id) {
    const doc = this.docs.find((d) => d.id === id) || this.getActive();
    return JSON.stringify({ version: 1, type: 'mathpad-doc', doc }, null, 2);
  }

  exportAllJson() {
    return JSON.stringify({ version: 1, type: 'mathpad-backup', docs: this.docs }, null, 2);
  }

  importJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    const imported = [];

    if (parsed?.type === 'mathpad-doc' && parsed.doc) {
      imported.push(parsed.doc);
    } else if (parsed?.type === 'mathpad-backup' && Array.isArray(parsed.docs)) {
      imported.push(...parsed.docs);
    } else if (parsed?.title && typeof parsed?.content === 'string') {
      imported.push(parsed);
    } else {
      throw new Error('Định dạng file JSON không hợp lệ.');
    }

    let firstNew = null;
    for (const item of imported) {
      const doc = this._makeDoc(item.title || 'Tài liệu đã nhập', item.content || '<p><br></p>');
      this.docs.unshift(doc);
      if (!firstNew) firstNew = doc;
    }

    if (firstNew) {
      this.activeId = firstNew.id;
      this._saveAll();
    }
    return { count: imported.length, activeDoc: firstNew };
  }
}
