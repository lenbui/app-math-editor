/**
 * Client for apps that want MathPad as their formula editor. Self-contained: copy this one file.
 *
 *   import { openMathPad } from './mathpad-client.js';
 *   const result = await openMathPad({ url: 'http://localhost:8765/embed.html', latex: '$x^2$' });
 *   if (result) label = result.text;   // { latex: 'x^2', mode: 'inline', text: '$x^2$' }, null if cancelled
 *
 * Rejects when MathPad does not answer (not running, wrong address, origin not allowed).
 */
export function openMathPad({ url, latex = '', mode = 'inline', theme = 'light', timeout = 15000 }) {
  const src = new URL(url, window.location.href);

  return new Promise((resolve, reject) => {
    const previousFocus = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-label', 'Soạn công thức');
    dialog.style.cssText = 'padding:0;border:0;border-radius:12px;overflow:hidden;width:min(760px,94vw);'
      + 'height:min(480px,90vh);max-width:none;max-height:none;box-shadow:0 16px 40px rgba(0,0,0,.3)';
    const frame = document.createElement('iframe');
    frame.title = 'MathPad';
    frame.allow = 'clipboard-write';
    frame.style.cssText = 'display:block;width:100%;height:100%;border:0';

    const finish = (settle, value) => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      dialog.remove();
      previousFocus?.focus?.();
      settle(value);
    };
    const timer = setTimeout(() => {
      finish(reject, new Error(`Không kết nối được MathPad tại ${src.origin}. Hãy kiểm tra MathPad đang chạy.`));
    }, timeout);

    const onMessage = (ev) => {
      if (ev.source !== frame.contentWindow || ev.origin !== src.origin || ev.data?.mathpad !== 1) return;
      if (ev.data.type === 'ready') {
        clearTimeout(timer);
        frame.contentWindow.postMessage({ mathpad: 1, type: 'open', latex, mode, theme }, src.origin);
        frame.focus();
      } else if (ev.data.type === 'insert') {
        finish(resolve, { latex: ev.data.latex, mode: ev.data.mode, text: ev.data.text });
      } else if (ev.data.type === 'cancel') {
        finish(resolve, null);
      }
    };

    window.addEventListener('message', onMessage);
    // Esc while the focus is still on the host page
    dialog.addEventListener('cancel', (ev) => {
      ev.preventDefault();
      finish(resolve, null);
    });
    // Keep the host's own shortcuts (Delete, Ctrl+Z...) from firing behind the dialog
    dialog.addEventListener('keydown', (ev) => ev.stopPropagation());

    frame.src = src.href;
    dialog.appendChild(frame);
    document.body.appendChild(dialog);
    dialog.showModal();
  });
}
