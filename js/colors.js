/**
 * Color palettes and color names shared by the toolbar, the formula editor and the exporters.
 */

/**
 * Names valid in CSS, KaTeX, MathJax and base xcolor, with their CSS values. xcolor gives some of
 * them another shade, so the .tex export redefines the ones it uses.
 */
export const NAMED_COLORS = {
  black: '#000000', darkgray: '#a9a9a9', gray: '#808080', lightgray: '#d3d3d3', white: '#ffffff',
  red: '#ff0000', brown: '#a52a2a', orange: '#ffa500', yellow: '#ffff00', olive: '#808000',
  lime: '#00ff00', green: '#008000', teal: '#008080', cyan: '#00ffff', blue: '#0000ff',
  violet: '#ee82ee', purple: '#800080', magenta: '#ff00ff', pink: '#ffc0cb',
};

export const TEXT_COLORS = {
  codes: [
    '#111827', '#4b5563', '#dc2626', '#be123c',
    '#ea580c', '#d97706', '#16a34a', '#059669',
    '#0d9488', '#2563eb', '#4f46e5', '#7c3aed',
    '#9333ea', '#db2777', '#78350f', '#64748b',
  ],
  names: [
    'black', 'gray', 'red', 'brown', 'orange', 'olive', 'green', 'teal',
    'blue', 'purple', 'violet', 'magenta', 'pink', 'cyan', 'lime', 'darkgray',
  ],
};

export const BG_COLORS = {
  codes: [
    '#fef08a', '#fef9c3', '#d9f99d', '#bbf7d0',
    '#a7f3d0', '#bae6fd', '#bfdbfe', '#ddd6fe',
    '#f5d0fe', '#fbcfe8', '#fecdd3', '#fed7aa',
    '#e5e7eb', '#f3f4f6', '#e0f2fe', '#fce7f3',
  ],
  names: [
    'yellow', 'lime', 'cyan', 'pink', 'lightgray', 'orange', 'violet', 'magenta',
    'red', 'green', 'blue', 'teal', 'olive', 'brown', 'purple', 'gray',
  ],
};

/** MathLive option: show named colors with the values above (it falls back to its own when undefined) */
export const namedColorMap = (name) => NAMED_COLORS[String(name).toLowerCase()];

/** '#rrggbb' for a CSS hex, rgb() or named color; null when there is none */
export function cssColorToHex(color) {
  const s = (color || '').trim().toLowerCase();
  if (Object.hasOwn(NAMED_COLORS, s)) return NAMED_COLORS[s];
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) return hex[1].length === 3 ? `#${hex[1].replace(/./g, '$&$&')}` : s;
  const rgb = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (!rgb || Number(rgb[4] ?? 1) === 0) return null;
  return `#${rgb.slice(1, 4).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}`;
}

/** The way a CSS color is written in LaTeX here: its name if it is one of ours, else '#rrggbb' */
export function colorNameOrHex(color) {
  const hex = cssColorToHex(color);
  return Object.keys(NAMED_COLORS).find((name) => NAMED_COLORS[name] === hex) || hex;
}
