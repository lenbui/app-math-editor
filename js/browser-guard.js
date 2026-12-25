/**
 * Keep the browser's own menu and shortcuts from interrupting editing.
 *
 * Left alone on purpose: reload (F5, Ctrl+R), full screen (F11), developer tools (F12,
 * Ctrl+Shift+I/J), print (Ctrl+P, the way to PDF) and the clipboard. Browsers never let a page
 * block Ctrl+T, Ctrl+N, Ctrl+W and switching tabs.
 */

const CTRL = new Set(['d', 'e', 'f', 'g', 'h', 'j', 'k', 'l', 'o', 's']);
const CTRL_SHIFT = new Set(['a', 'b', 'd', 'delete', 'e', 'g', 'h', 'k', 'm', 'o', 'p', 's', 'u', 'y']);
// In text these are bold / italic / underline, done by the browser itself
const CTRL_OUTSIDE_TEXT = new Set(['b', 'i', 'u']);
const ALT = new Set(['arrowleft', 'arrowright', 'home', 'd', 'e', 'f']);
const PLAIN = new Set(['f3', 'f6', 'f7', 'f10']);

/** `inText`: the caret is in the rich text (not in a formula or an input) */
export function isBrowserShortcut(ev, { inText = false, mac = false } = {}) {
  const key = (ev.key || '').toLowerCase();
  const ctrl = ev.ctrlKey || ev.metaKey;
  if (PLAIN.has(key)) return true;
  if (ctrl && ev.altKey) return false; // AltGr types characters
  if (ctrl) return ev.shiftKey ? CTRL_SHIFT.has(key) : CTRL.has(key) || (!inText && CTRL_OUTSIDE_TEXT.has(key));
  return ev.altKey && !mac && ALT.has(key); // on a Mac, Alt types characters and moves by words
}

export function blockBrowserUi() {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);

  window.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // Bubble phase: the app's and MathLive's own handlers have already run
  window.addEventListener('keydown', (ev) => {
    const inText = Boolean(ev.target.isContentEditable) && ev.target.tagName !== 'MATH-FIELD';
    if (isBrowserShortcut(ev, { inText, mac })) ev.preventDefault();
  });
}
