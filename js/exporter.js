/**
 * Multi-format Exporter:
 * - Markdown + LaTeX (.md)
 * - Standalone LaTeX (.tex)
 * - Formula Vector SVG & High-DPI PNG (via lazy-loaded MathJax tex-svg)
 */

import { toPortableLatex } from './latex-normalize.js?v=12';

const ZWSP_RE = /\u200B/g;

function cleanText(str) {
  return str.replace(ZWSP_RE, '');
}

function escapeLatexText(str) {
  return cleanText(str)
    .replace(/\\/g, '\u0000BACKSLASH\u0000')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/\u0000BACKSLASH\u0000/g, '\\textbackslash{}');
}

function getMathLatex(node) {
  const mf = node.querySelector('math-field');
  if (mf && typeof mf.value === 'string') return toPortableLatex(mf.value);
  return toPortableLatex(node.dataset.latex);
}

/* ---------- Markdown Export ---------- */

function serializeInlineMd(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    return cleanText(node.textContent);
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  if (node.classList.contains('math-node')) {
    const tex = getMathLatex(node);
    if (!tex) return '';
    return node.dataset.mode === 'block' ? `\n\n$$\n${tex}\n$$\n\n` : `$${tex}$`;
  }

  const tag = node.tagName;
  const inner = Array.from(node.childNodes).map(serializeInlineMd).join('');

  if (tag === 'BR') return '\n';
  if (tag === 'STRONG' || tag === 'B') return inner.trim() ? `**${inner}**` : '';
  if (tag === 'EM' || tag === 'I') return inner.trim() ? `*${inner}*` : '';
  if (tag === 'U') return inner.trim() ? `<u>${inner}</u>` : '';
  if (tag === 'CODE') return inner.trim() ? `\`${inner}\`` : '';
  return inner;
}

export function domToMarkdown(editorEl, title = '') {
  const lines = [];

  for (const child of editorEl.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      const t = cleanText(child.textContent).trim();
      if (t) lines.push(t);
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    if (child.classList.contains('math-node')) {
      const tex = getMathLatex(child);
      if (tex) lines.push(`$$\n${tex}\n$$`);
      continue;
    }

    const tag = child.tagName;
    if (tag === 'H1') lines.push(`# ${serializeInlineMd(child).trim()}`);
    else if (tag === 'H2') lines.push(`## ${serializeInlineMd(child).trim()}`);
    else if (tag === 'H3') lines.push(`### ${serializeInlineMd(child).trim()}`);
    else if (tag === 'UL') {
      const items = Array.from(child.querySelectorAll(':scope > li'))
        .map((li) => `- ${serializeInlineMd(li).trim()}`);
      if (items.length) lines.push(items.join('\n'));
    } else if (tag === 'OL') {
      const items = Array.from(child.querySelectorAll(':scope > li'))
        .map((li, i) => `${i + 1}. ${serializeInlineMd(li).trim()}`);
      if (items.length) lines.push(items.join('\n'));
    } else {
      const content = serializeInlineMd(child).trim();
      if (content) lines.push(content);
    }
  }

  return lines.join('\n\n').trim() || (title ? `# ${title}` : '');
}

/* ---------- LaTeX Export ---------- */

function cssColorToHex6(colorStr) {
  if (!colorStr) return null;
  const s = colorStr.trim().toLowerCase();
  if (!s || s === 'inherit' || s === 'initial' || s === 'transparent' || s === 'rgba(0, 0, 0, 0)') {
    return null;
  }
  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    let h = hexMatch[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return h.toUpperCase();
  }
  const rgbMatch = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    const toHex = (n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return (toHex(rgbMatch[1]) + toHex(rgbMatch[2]) + toHex(rgbMatch[3])).toUpperCase();
  }
  return null;
}

function normalizeMathLatexForTex(tex) {
  // Convert MathLive's \textcolor{#rrggbb} and \colorbox{#rrggbb} to standard xcolor [HTML]{RRGGBB}
  return tex
    .replace(/\\textcolor\{#([0-9a-fA-F]{6})\}/g, (_, hex) => `\\textcolor[HTML]{${hex.toUpperCase()}}`)
    .replace(/\\colorbox\{#([0-9a-fA-F]{6})\}/g, (_, hex) => `\\colorbox[HTML]{${hex.toUpperCase()}}`);
}

function serializeInlineTex(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeLatexText(node.textContent);
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  if (node.classList.contains('math-node')) {
    const tex = normalizeMathLatexForTex(getMathLatex(node));
    if (!tex) return '';
    return node.dataset.mode === 'block' ? `\n\\[\n${tex}\n\\]\n` : `$${tex}$`;
  }

  const tag = node.tagName;
  let inner = Array.from(node.childNodes).map(serializeInlineTex).join('');

  if (tag === 'BR') return ' \\\\\n';
  if (!inner.trim()) return inner;

  if (tag === 'STRONG' || tag === 'B') inner = `\\textbf{${inner}}`;
  else if (tag === 'EM' || tag === 'I') inner = `\\textit{${inner}}`;
  else if (tag === 'U') inner = `\\underline{${inner}}`;
  else if (tag === 'CODE') inner = `\\texttt{${inner}}`;

  // Apply inline text color & background highlight if present
  const fgHex = cssColorToHex6(node.style?.color || (tag === 'FONT' ? node.getAttribute('color') : ''));
  const bgHex = cssColorToHex6(node.style?.backgroundColor);

  if (fgHex) inner = `\\textcolor[HTML]{${fgHex}}{${inner}}`;
  if (bgHex) inner = `\\colorbox[HTML]{${bgHex}}{${inner}}`;

  return inner;
}

export function domToLatex(editorEl, title = 'Tài liệu toán học') {
  const body = [];

  for (const child of editorEl.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      const t = escapeLatexText(child.textContent).trim();
      if (t) body.push(t);
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    if (child.classList.contains('math-node')) {
      const tex = normalizeMathLatexForTex(getMathLatex(child));
      if (tex) body.push(`\\[\n${tex}\n\\]`);
      continue;
    }

    const tag = child.tagName;
    if (tag === 'H1') body.push(`\\section*{${serializeInlineTex(child).trim()}}`);
    else if (tag === 'H2') body.push(`\\subsection*{${serializeInlineTex(child).trim()}}`);
    else if (tag === 'H3') body.push(`\\subsubsection*{${serializeInlineTex(child).trim()}}`);
    else if (tag === 'UL') {
      const items = Array.from(child.querySelectorAll(':scope > li'))
        .map((li) => `  \\item ${serializeInlineTex(li).trim()}`);
      if (items.length) body.push(`\\begin{itemize}\n${items.join('\n')}\n\\end{itemize}`);
    } else if (tag === 'OL') {
      const items = Array.from(child.querySelectorAll(':scope > li'))
        .map((li) => `  \\item ${serializeInlineTex(li).trim()}`);
      if (items.length) body.push(`\\begin{enumerate}\n${items.join('\n')}\n\\end{enumerate}`);
    } else {
      const content = serializeInlineTex(child).trim();
      if (content) body.push(content);
    }
  }

  return [
    '\\documentclass[12pt,a4paper]{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[vietnamese]{babel}',
    '\\usepackage{amsmath, amssymb, amsthm, bm}',
    '\\usepackage{xcolor}',
    '\\usepackage[margin=2cm]{geometry}',
    '',
    `\\title{${escapeLatexText(title)}}`,
    '\\date{}',
    '',
    '\\begin{document}',
    '',
    body.join('\n\n'),
    '',
    '\\end{document}',
  ].join('\n');
}

/* ---------- File Download Helper ---------- */

export function downloadFile(content, filename, mime = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function sanitizeFilename(name, fallback = 'document') {
  return (name || fallback)
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .slice(0, 60) || fallback;
}

/* ---------- Lazy MathJax SVG & PNG Formula Exporter ---------- */

let mathJaxReadyPromise = null;

function loadMathJaxSvg() {
  if (window.MathJax?.tex2svgPromise) {
    return Promise.resolve(window.MathJax);
  }
  if (mathJaxReadyPromise) return mathJaxReadyPromise;

  mathJaxReadyPromise = new Promise((resolve, reject) => {
    window.MathJax = {
      // Without these two, unknown commands are drawn as red text instead of being reported
      tex: { inlineMath: [['$', '$']], packages: { '[-]': ['noundefined', 'noerrors'] } },
      svg: { fontCache: 'none' },
      startup: {
        typeset: false,
        ready: () => {
          window.MathJax.startup.defaultReady();
          resolve(window.MathJax);
        },
      },
    };
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js';
    script.async = true;
    script.onerror = () => reject(new Error('Không thể tải bộ xuất ảnh SVG/PNG (cần kết nối mạng).'));
    document.head.appendChild(script);
  });

  return mathJaxReadyPromise;
}

export async function renderLatexToSvgString(latex) {
  const MJ = await loadMathJaxSvg();
  const container = await MJ.tex2svgPromise(toPortableLatex(latex), { display: true });
  const failed = container.querySelector('[data-mjx-error]');
  if (failed) throw new Error(`Không xuất được ảnh: ${failed.getAttribute('data-mjx-error')}`);
  const svg = container.querySelector('svg');
  if (!svg) throw new Error('Không thể chuyển công thức sang SVG.');

  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.style.color = '#111827';

  // Convert ex dimensions to crisp pixel dimensions for standalone SVG/PNG
  const widthEx = parseFloat(svg.getAttribute('width')) || 10;
  const heightEx = parseFloat(svg.getAttribute('height')) || 3;
  const pxPerEx = 11;
  svg.setAttribute('width', `${Math.ceil(widthEx * pxPerEx)}px`);
  svg.setAttribute('height', `${Math.ceil(heightEx * pxPerEx)}px`);

  return new XMLSerializer().serializeToString(svg);
}

export async function renderLatexToPngBlob(latex, scale = 3) {
  const svgStr = await renderLatexToSvgString(latex);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Không thể render ảnh PNG từ SVG.'));
      image.src = url;
    });

    const pad = 16;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((img.width + pad * 2) * scale);
    canvas.height = Math.ceil((img.height + pad * 2) * scale);

    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, img.width + pad * 2, img.height + pad * 2);
    ctx.drawImage(img, pad, pad);

    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
