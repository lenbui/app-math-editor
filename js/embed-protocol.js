/**
 * Messages between a host app and embed.html (no DOM, testable on its own).
 *
 *   embed -> host  { mathpad: 1, type: 'ready' }
 *   host  -> embed { mathpad: 1, type: 'open', latex, mode, theme }
 *   embed -> host  { mathpad: 1, type: 'insert', latex, mode, text }   text = $latex$ or $$latex$$
 *   embed -> host  { mathpad: 1, type: 'cancel' }
 */

export const PROTOCOL = 1;

// Apps on this machine may always embed the editor. Add deployed hosts here, e.g. 'https://studio.example.com'
export const ALLOWED_ORIGINS = [];

export function isAllowedOrigin(origin, ownOrigin, extra = ALLOWED_ORIGINS) {
  if (!origin || origin === 'null') return false;
  if (origin === ownOrigin || extra.includes(origin)) return true;
  try {
    const { protocol, hostname } = new URL(origin);
    return /^https?:$/.test(protocol) && /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9-]+\.localhost)$/.test(hostname);
  } catch {
    return false;
  }
}

/** Accept a bare formula or one still wrapped in $ $, $$ $$, \( \) or \[ \]; delimiters decide the mode */
export function parseOpenMessage(data) {
  if (data?.mathpad !== PROTOCOL || data.type !== 'open') return null;
  let latex = typeof data.latex === 'string' ? data.latex.trim() : '';
  let mode = data.mode === 'block' ? 'block' : 'inline';
  const wrapped = latex.match(/^(?:\$\$([\s\S]*)\$\$|\\\[([\s\S]*)\\\]|\\\(([\s\S]*)\\\)|\$([^$]*)\$)$/);
  if (wrapped) {
    const display = wrapped[1] ?? wrapped[2];
    mode = display !== undefined ? 'block' : 'inline';
    latex = (display ?? wrapped[3] ?? wrapped[4]).trim();
  }
  return { latex, mode, theme: data.theme === 'dark' ? 'dark' : 'light' };
}
