/**
 * Turn MathLive's LaTeX dialect into LaTeX that KaTeX, MathJax and pdfLaTeX accept.
 * Every path that takes a formula out of the app (copy, .tex, .md, SVG/PNG) goes through here;
 * documents keep MathLive's own LaTeX so editing stays lossless.
 */

const MATHLIVE_ONLY = {
  differentialD: '\\mathrm{d}',
  capitalDifferentialD: '\\mathrm{D}',
  exponentialE: '\\mathrm{e}',
  imaginaryI: '\\mathrm{i}',
  imaginaryJ: '\\mathrm{j}',
  doubleprime: '\\prime\\prime',
  questeq: '\\stackrel{?}{=}',
  Colon: '\\mathrel{::}',
  slash: '/',
};

const MATHLIVE_ONLY_RE = new RegExp(
  `([\\^_]\\s*)?\\\\(${Object.keys(MATHLIVE_ONLY).join('|')})(?![A-Za-z])\\s*`, 'g'
);

// End index (exclusive) of the balanced group opening at `start`, or -1
function groupEnd(src, start, open, close) {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '\\') { i++; continue; }
    if (src[i] === open) depth++;
    else if (src[i] === close && --depth === 0) return i + 1;
  }
  return -1;
}

// \placeholder[id]{content} -> {content}; an empty slot becomes {} so \frac{a}{} stays valid
function unwrapPlaceholders(src) {
  const re = /\\placeholder(?![A-Za-z])/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(src))) {
    let pos = re.lastIndex;
    while (src[pos] === '[') {
      const end = groupEnd(src, pos, '[', ']');
      if (end < 0) break;
      pos = end;
    }
    let body = '';
    if (src[pos] === '{') {
      const end = groupEnd(src, pos, '{', '}');
      if (end > 0) {
        body = src.slice(pos + 1, end - 1);
        pos = end;
      }
    }
    out += `${src.slice(last, m.index)}{${unwrapPlaceholders(body)}}`;
    last = pos;
    re.lastIndex = pos;
  }
  return out + src.slice(last);
}

export function hasEmptySlot(latex) {
  return /\\placeholder(?:\[[^\]]*\])?\{\s*\}/.test(latex || '');
}

export function toPortableLatex(latex) {
  return unwrapPlaceholders(latex || '')
    .replace(MATHLIVE_ONLY_RE, (_, script, name) => (
      script ? `${script}{${MATHLIVE_ONLY[name]}}` : MATHLIVE_ONLY[name]
    ))
    .trim();
}

/** Formula with the delimiters matching how it sits in the document */
export function toDelimitedLatex(latex, mode) {
  const tex = toPortableLatex(latex);
  if (!tex) return '';
  return mode === 'block' ? `$$${tex}$$` : `$${tex}$`;
}
