/**
 * Rebuild document HTML from an allow-list before it enters the editor. Documents may come from
 * an imported .json, so nothing in them can be trusted to be script-free.
 * Unknown tags lose the tag but keep their text; only tags that carry code or widgets are dropped.
 */

const TAGS = new Set((
  'P DIV BR HR H1 H2 H3 H4 H5 H6 UL OL LI DL DT DD BLOCKQUOTE PRE CODE KBD SAMP SPAN FONT CENTER '
  + 'STRONG B EM I U S STRIKE DEL INS MARK SMALL BIG SUB SUP A IMG FIGURE FIGCAPTION '
  + 'TABLE CAPTION COLGROUP COL THEAD TBODY TFOOT TR TH TD'
).split(' '));

const DROPPED = new Set((
  'SCRIPT STYLE LINK META BASE TITLE TEMPLATE NOSCRIPT IFRAME FRAME FRAMESET OBJECT EMBED APPLET '
  + 'FORM INPUT BUTTON SELECT TEXTAREA AUDIO VIDEO CANVAS SVG MATH MATH-FIELD'
).split(' '));

const ATTRIBUTES = new Set([
  'align', 'alt', 'border', 'color', 'colspan', 'dir', 'face', 'height', 'lang', 'rowspan',
  'size', 'span', 'start', 'title', 'type', 'valign', 'value', 'width',
]);

// Nothing that could cover the app's own interface (position, z-index, transform...)
const STYLE = /^(color|background-color|font|font-(family|size|style|variant|weight|stretch)|line-height|letter-spacing|word-spacing|white-space|vertical-align|list-style-type|text-(align|decoration|indent|transform)(-.+)?|(margin|padding)-(top|right|bottom|left)|border-.+|(max-|min-)?(width|height))$/;

const LINK = /^(https?:|mailto:|#)/i;
const IMAGE = /^(https?:|data:image\/(png|jpe?g|gif|webp|bmp);)/i;

function copyAttributes(from, to) {
  for (const { name, value } of from.attributes) {
    if (ATTRIBUTES.has(name)) to.setAttribute(name, value);
  }
  if (from.tagName === 'A' && LINK.test(from.getAttribute('href')?.trim() || '')) {
    to.setAttribute('href', from.getAttribute('href').trim());
  }
  if (from.tagName === 'IMG' && IMAGE.test(from.getAttribute('src')?.trim() || '')) {
    to.setAttribute('src', from.getAttribute('src').trim());
  }
  for (const prop of Array.from(from.style)) {
    const value = from.style.getPropertyValue(prop);
    if (STYLE.test(prop) && !/url\(/i.test(value)) to.style.setProperty(prop, value);
  }
}

function copyChildren(from, to) {
  for (const child of from.childNodes) {
    if (child.nodeType === 3) {
      to.appendChild(document.createTextNode(child.textContent));
      continue;
    }
    const tag = child.nodeType === 1 ? child.tagName.toUpperCase() : '';
    if (!tag || DROPPED.has(tag)) continue;

    if (child.classList.contains('math-node')) {
      const isBlock = child.dataset.mode ? child.dataset.mode === 'block' : child.classList.contains('math-node-block');
      const mode = isBlock ? 'block' : 'inline';
      const node = document.createElement(isBlock ? 'div' : 'span');
      node.className = `math-node math-node-${mode}`;
      node.setAttribute('contenteditable', 'false');
      node.dataset.mode = mode;
      node.dataset.latex = child.dataset.latex ?? child.textContent.trim();
      to.appendChild(node);
      continue;
    }
    if (!TAGS.has(tag)) {
      copyChildren(child, to);
      continue;
    }
    const el = document.createElement(tag);
    copyAttributes(child, el);
    copyChildren(child, el);
    to.appendChild(el);
  }
}

/** Safe DOM for stored or imported HTML (parsed in an inert document, so nothing loads or runs) */
export function sanitizeDocumentHtml(html) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const fragment = document.createDocumentFragment();
  copyChildren(parsed.body, fragment);
  return fragment;
}
