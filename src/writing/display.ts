import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { EditorView } from 'prosemirror-view';

type KeyboardAccess = { lock: (codes: string[]) => Promise<void>; unlock: () => void };

function usePreference(name: string) {
  const key = 'swdr.writing.' + name;
  const [enabled, set] = useState(() => {
    try { return localStorage.getItem(key) === 'true'; } catch { return false; }
  });
  const toggle = () => {
    set(!enabled);
    try { localStorage.setItem(key, String(!enabled)); } catch { /* In-memory preference only. */ }
  };
  return [enabled, toggle] as const;
}

export function useWritingDisplay(view: RefObject<EditorView | null>, scroller: RefObject<HTMLElement | null>, status: (message: string) => void) {
  const [continuous, toggleContinuous] = usePreference('continuous');
  const [typewriter, toggleTypewriter] = usePreference('typewriter');
  const [fullScreen, setFullScreen] = useState(false);
  const frame = useRef(0);
  const center = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const editor = view.current;
      const panel = scroller.current;
      if (!panel || !editor?.hasFocus() || !editor.state.selection.empty || editor.composing) return;
      const box = panel.getBoundingClientRect();
      const caret = editor.coordsAtPos(editor.state.selection.head);
      panel.scrollTop += Math.round((caret.top + caret.bottom - box.top - box.bottom) / 2);
    });
  }, [view, scroller]);

  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    if (typewriter) center();
    else if (editor.hasFocus()) editor.dispatch(editor.state.tr.scrollIntoView());
    return () => { cancelAnimationFrame(frame.current); frame.current = 0; };
  }, [typewriter, continuous, center, view]);

  const keyboard = (navigator as Navigator & { keyboard?: KeyboardAccess }).keyboard;
  const owned = useRef(false);
  useEffect(() => {
    function changed() {
      setFullScreen(Boolean(document.fullscreenElement));
      if (!document.fullscreenElement && owned.current) {
        owned.current = false;
        keyboard?.unlock?.();
      }
    }
    document.addEventListener('fullscreenchange', changed);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      if (owned.current) {
        keyboard?.unlock?.();
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      }
    };
  }, [keyboard]);

  async function toggleFullScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        owned.current = true;
        // Only request the number row. Escape, Tab, clipboard and browser navigation stay with the host.
        if (keyboard?.lock) {
          try { await keyboard.lock(Array.from({ length: 10 }, (_, i) => 'Digit' + i)); }
          catch { status('The browser may reserve number shortcuts. Press F2, then a number.'); }
        }
      }
    } catch { status('Full screen is unavailable in this window. Focus mode is still available.'); }
    view.current?.focus();
  }

  return { continuous, toggleContinuous, typewriter, toggleTypewriter, fullScreen, toggleFullScreen, center };
}
