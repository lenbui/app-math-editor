/**
 * Copy / paste of prose mixed with formulas.
 * A live <math-field> cannot be cloned by the browser (its value is lost), so formulas travel
 * as `.math-node[data-latex]` placeholders in HTML and as $...$ / $$...$$ in plain text.
 * Everything read back is rebuilt from an allow-list, never inserted as raw HTML.
 */

import { toDelimitedLatex } from './latex-normalize.js?v=12';

const ZWSP_RE = /\u200B/g;

// Same rules as DrawMotion (app-animation): `$5 và $6` is prose, not a formula
const MATH_TOKEN = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?=[^\s$])([^$\n]*?[^\s$])\$/g;

const BLOCK_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'UL', 'OL', 'DIV', 'BLOCKQUOTE', 'SECTION', 'ARTICLE']);
const INLINE_TAGS = new Set(['STRONG', 'B', 'EM', 'I', 'U', 'CODE', 'BR', 'SPAN']);
const DROPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'MATH-FIELD']);
const KEPT_STYLES = ['color', 'background-color', 'text-align', 'font-weight', 'font-style', 'text-decoration'];

const isMath = (node) => node.nodeType === 1 && node.classList.contains('math-node');
const isBlockMath = (node) => isMath(node) && node.dataset.mode === 'block';

function mathPlaceholder(latex, mode) {
  const el = document.createElement(mode === 'block' ? 'div' : 'span');
  el.className = `math-node math-node-${mode}`;
  el.setAttribute('contenteditable', 'false');
  el.dataset.mode = mode;
  el.dataset.latex = latex;
  return el;
}

export function hasMathText(text) {
  return text.search(MATH_TOKEN) !== -1;
}

/* ---------- Copy ---------- */

function toPlainText(node) {
  if (node.nodeType === 3) return node.textContent.replace(ZWSP_RE, '');
  if (node.nodeType !== 1 && node.nodeType !== 11) return '';
  if (node.nodeType === 1) {
    if (isMath(node)) {
      const tex = toDelimitedLatex(node.dataset.latex, node.dataset.mode);
      return isBlockMath(node) ? `\n${tex}\n` : tex;
    }
    if (node.tagName === 'BR') return '\n';
  }
  const inner = Array.from(node.childNodes).map(toPlainText).join('');
  if (node.tagName === 'LI') return `\n- ${inner.trim()}\n`;
  return BLOCK_TAGS.has(node.tagName) ? `\n${inner}\n` : inner;
}

/** {html, text} for a range, or null when it holds no formula (native copy is fine then) */
export function rangeToClipboard(range, editorEl) {
  const fragment = range.cloneContents();
  const cloned = fragment.querySelectorAll('.math-node');
  if (!cloned.length) return null;

  const live = Array.from(editorEl.querySelectorAll('.math-node')).filter((n) => range.intersectsNode(n));
  // intersectsNode also reports nodes that merely touch the range's edge
  const inside = live.filter((n) => {
    const own = document.createRange();
    own.selectNode(n);
    return range.compareBoundaryPoints(Range.START_TO_END, own) > 0
      && range.compareBoundaryPoints(Range.END_TO_START, own) < 0;
  });
  cloned.forEach((node, i) => {
    const latex = inside[i]?.querySelector('math-field')?.value ?? '';
    node.replaceWith(mathPlaceholder(latex, node.dataset.mode));
  });

  const holder = document.createElement('div');
  holder.appendChild(fragment);
  return {
    html: holder.innerHTML,
    text: toPlainText(holder).replace(/\n{2,}/g, '\n').trim(),
  };
}

/* ---------- Paste: both readers return a list of top-level block elements ---------- */

function sanitizeInto(parent, source) {
  for (const child of source.childNodes) {
    if (child.nodeType === 3) {
      parent.appendChild(document.createTextNode(child.textContent));
      continue;
    }
    if (child.nodeType !== 1 || DROPPED_TAGS.has(child.tagName)) continue;
    if (isMath(child)) {
      parent.appendChild(mathPlaceholder(child.dataset.latex || '', isBlockMath(child) ? 'block' : 'inline'));
      continue;
    }
    const tag = child.tagName;
    if (!BLOCK_TAGS.has(tag) && !INLINE_TAGS.has(tag) && tag !== 'LI') {
      sanitizeInto(parent, child);
      continue;
    }
    const el = document.createElement(tag);
    for (const prop of KEPT_STYLES) {
      const value = child.style.getPropertyValue(prop);
      if (value) el.style.setProperty(prop, value);
    }
    sanitizeInto(el, child);
    parent.appendChild(el);
  }
}

// Flatten into P / H1-H3 / UL / OL / block-math siblings; loose inline content is wrapped in <p>
function toBlocks(root) {
  const blocks = [];
  const walk = (container, makeWrapper) => {
    let current = null;
    for (const node of Array.from(container.childNodes)) {
      const tag = node.tagName;
      if (isBlockMath(node) || tag === 'UL' || tag === 'OL') {
        current = null;
        blocks.push(node);
      } else if (BLOCK_TAGS.has(tag)) {
        current = null;
        const keep = /^(P|H[1-3])$/.test(tag);
        walk(node, () => (keep ? node.cloneNode(false) : document.createElement('p')));
      } else {
        if (!current) {
          if (node.nodeType === 3 && !node.textContent.trim() && !blocks.length && container.childNodes.length > 1
            && Array.from(container.childNodes).some((n) => BLOCK_TAGS.has(n.tagName))) continue;
          current = makeWrapper();
          blocks.push(current);
        }
        current.appendChild(node);
      }
    }
  };
  walk(root, () => document.createElement('p'));
  return blocks;
}

export function blocksFromHtml(html) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const root = document.createElement('div');
  sanitizeInto(root, parsed.body);
  return toBlocks(root);
}

export function blocksFromText(text) {
  const blocks = [];
  let current = null;
  const inline = (node) => {
    if (!current) {
      current = document.createElement('p');
      blocks.push(current);
    }
    current.appendChild(node);
  };
  const prose = (chunk) => {
    chunk.split(/\r?\n/).forEach((line, i) => {
      if (i > 0) current = null;
      if (line) inline(document.createTextNode(line));
    });
  };

  let last = 0;
  for (const m of text.matchAll(MATH_TOKEN)) {
    prose(text.slice(last, m.index));
    const display = m[1] ?? m[2];
    if (display !== undefined) {
      current = null;
      blocks.push(mathPlaceholder(display.trim(), 'block'));
    } else {
      inline(mathPlaceholder((m[3] ?? m[4]).trim(), 'inline'));
    }
    last = m.index + m[0].length;
  }
  prose(text.slice(last));
  return blocks.filter((b) => isMath(b) || b.textContent.trim() || b.querySelector('.math-node'));
}

/** Blocks to insert for a paste event, or null to leave the paste to the browser */
export function blocksFromClipboard(data) {
  const html = data.getData('text/html');
  if (/class="[^"]*\bmath-node\b/.test(html)) return blocksFromHtml(html);

  const text = data.getData('text/plain');
  // Copied from inside a formula: MathLive's own LaTeX is exact, the text only tells the mode
  const latex = data.getData('application/x-latex');
  if (latex) {
    const mode = text.trim().startsWith('$$') ? 'block' : 'inline';
    if (mode === 'block') return [mathPlaceholder(latex, mode)];
    const p = document.createElement('p');
    p.appendChild(mathPlaceholder(latex, mode));
    return [p];
  }
  return text && hasMathText(text) ? blocksFromText(text) : null;
}
