/**
 * Multi-document localStorage manager & JSON backup/restore
 */

const STORAGE_KEY = 'mathpad_docs_v1';
const ACTIVE_KEY = 'mathpad_active_doc_v1';
const CORRUPT_PREFIX = 'mathpad_docs_corrupt_';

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

const isDoc = (d) => Boolean(d) && typeof d.id === 'string' && typeof d.content === 'string';

/**
 * localStorage is shared by every open tab, so each write starts from what is stored now,
 * changes only the document concerned, and touches `this.docs` only once the write succeeded.
 * Methods that write throw an Error with a message for the user when the browser refuses.
 */
export class DocumentStore {
  constructor() {
    this.corruptBackupKey = null; // where unreadable data was set aside, if any
    this.blocked = false; // unreadable data that could not be set aside: never overwrite it
    this.activeVersion = 0; // updatedAt of the active document when this tab last read or wrote it
    this.docs = this._loadAll();

    if (this.docs.length === 0) {
      const welcome = this._makeDoc('Hướng dẫn nhanh MathPad', WELCOME_CONTENT);
      this.docs = [welcome];
      this._activate(welcome.id);
      try {
        this._commit(() => [welcome]);
      } catch { /* reported on the first real save */ }
    } else {
      const savedActive = localStorage.getItem(ACTIVE_KEY);
      this._activate(this.docs.some((d) => d.id === savedActive) ? savedActive : this.docs[0].id);
    }
  }

  _activate(id) {
    this.activeId = id;
    this.activeVersion = this.docs.find((d) => d.id === id)?.updatedAt ?? 0;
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

  /** Parse stored documents; throws when the stored value is unreadable */
  _read() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('not a document list');
    return parsed;
  }

  _loadAll() {
    let docs = [];
    let damaged = false;
    try {
      const all = this._read();
      docs = all.filter(isDoc);
      damaged = docs.length !== all.length;
    } catch {
      damaged = true;
    }
    if (damaged) {
      const key = CORRUPT_PREFIX + Date.now();
      try {
        localStorage.setItem(key, localStorage.getItem(STORAGE_KEY));
        this.corruptBackupKey = key;
      } catch {
        this.blocked = true;
      }
    }
    return docs;
  }

  _commit(change) {
    if (this.blocked) {
      throw new Error('Dữ liệu cũ bị hỏng và không đủ chỗ để sao lưu. Hãy xuất tài liệu ra file .json.');
    }
    let current;
    try {
      current = this._read().filter(isDoc);
    } catch {
      current = this.docs;
    }
    const next = change([...current]);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      throw new Error('Bộ nhớ trình duyệt đã đầy, chưa lưu được. Hãy xuất file .json hoặc xóa bớt tài liệu.');
    }
    this.docs = next;
    this._rememberActive();
  }

  _rememberActive() {
    try {
      localStorage.setItem(ACTIVE_KEY, this.activeId);
    } catch { /* only decides which document opens next time */ }
  }

  /**
   * Another tab wrote to storage: pick up its list.
   * Returns true when the active document itself was changed or removed there.
   */
  refresh() {
    let docs;
    try {
      docs = this._read().filter(isDoc);
    } catch {
      return false;
    }
    if (docs.length === 0) return false;
    this.docs = docs;
    return docs.find((d) => d.id === this.activeId)?.updatedAt !== this.activeVersion;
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
      this._activate(id);
      this._rememberActive();
    }
    return this.getActive();
  }

  _add(doc) {
    this._commit((docs) => [doc, ...docs]);
    this._activate(doc.id);
    this._rememberActive();
    return doc;
  }

  create(title = 'Tài liệu chưa đặt tên', content = '<p><br></p>') {
    return this._add(this._makeDoc(title, content));
  }

  /**
   * Save the active document. If another tab changed it meanwhile, both versions are kept:
   * this one becomes a new active document and `conflict` is true.
   */
  updateActive({ title, content }) {
    const stored = this._storedActive();
    if (stored && stored.updatedAt !== this.activeVersion
      && (stored.title !== title || stored.content !== content)) {
      const copy = this._add(this._makeDoc(`${title} (Bản xung đột)`, content));
      return { doc: copy, conflict: true };
    }

    const base = stored || this.getActive();
    const doc = { ...base, id: this.activeId, title, content, updatedAt: Date.now() };
    this._commit((docs) => (
      docs.some((d) => d.id === doc.id) ? docs.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...docs]
    ));
    this.activeVersion = doc.updatedAt;
    return { doc, conflict: false };
  }

  _storedActive() {
    try {
      return this._read().find((d) => d?.id === this.activeId);
    } catch {
      return undefined;
    }
  }

  duplicate(id) {
    const src = this.docs.find((d) => d.id === id);
    if (!src) return null;
    return this._add(this._makeDoc(`${src.title} (Bản sao)`, src.content));
  }

  remove(id) {
    this._commit((docs) => {
      const rest = docs.filter((d) => d.id !== id);
      return rest.length ? rest : [this._makeDoc('Tài liệu chưa đặt tên', '<p><br></p>')];
    });
    if (!this.docs.some((d) => d.id === this.activeId)) {
      this._activate(this.docs[0].id);
      this._rememberActive();
    }
    return this.getActive();
  }

  /** `live` is the editor's current {title, content}, which may not have been saved yet */
  exportSingleJson(live) {
    return JSON.stringify({ version: 1, type: 'mathpad-doc', doc: { ...this.getActive(), ...live } }, null, 2);
  }

  exportAllJson(live) {
    const docs = this.docs.map((d) => (d.id === this.activeId ? { ...d, ...live } : d));
    return JSON.stringify({ version: 1, type: 'mathpad-backup', docs }, null, 2);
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

    if (!imported.length || !imported.every((item) => item && typeof item.content === 'string')) {
      throw new Error('Định dạng file JSON không hợp lệ.');
    }
    const added = imported.map((item) => (
      this._makeDoc(String(item.title || 'Tài liệu đã nhập'), item.content || '<p><br></p>')
    ));
    const firstNew = added[0] || null;
    if (firstNew) {
      this._commit((docs) => [...added, ...docs]);
      this._activate(firstNew.id);
      this._rememberActive();
    }
    return { count: imported.length, activeDoc: firstNew };
  }
}
