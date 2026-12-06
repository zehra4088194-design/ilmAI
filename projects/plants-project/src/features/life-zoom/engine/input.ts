'use client';
/** Canvas gestures and keyboard navigation. HUD controls keep their native keyboard behaviour. */
import { useEffect, type RefObject } from 'react';
import { getLevel, getNode } from '../core/registry';
import { useLZ } from '../core/store';
import { applyZoom, clearPointerAnchor, clearPush, diveAtPointer, registerFrameInput, registerTap, resetView, rig, setPointerPosition } from './rig';
import { useEngine } from './state';
import { getVisibleNodes } from '../exploration/selectors';
import { CameraKeyState, PinchZoomBatch } from './gestureState';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const isEditable = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};
const isControl = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  return isEditable(target) || !!el?.closest?.('button,a,[role="button"],[role="dialog"],[data-lz-ui]');
};

function zoomNode(id: string | null) {
  if (rig.locked) return;
  if (id && getNode(id)?.zoomTo) {
    rig.autoTarget = id;
    useLZ.getState().zoomIntoNode(id);
  } else diveAtPointer();
}

export function useViewportInput(root: RefObject<HTMLElement | null>, box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const surface = root.current;
    const onWheel = (e: WheelEvent) => {
      if (isControl(e.target) || useLZ.getState().openModal) return;
      e.preventDefault();
      setPointerPosition(e.clientX, e.clientY);
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      const d = clamp(e.deltaY * unit, -160, 160);
      applyZoom(d * (e.ctrlKey ? 0.006 : 0.0024), { x: e.clientX, y: e.clientY });
    };
    const pts = new Map<number, { x: number; y: number }>();
    const pinch = new PinchZoomBatch();
    let multi = false;
    let down: { id: number; x: number; y: number; t: number } | null = null;
    const spread = () => {
      const [a, b] = [...pts.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const midpoint = () => {
      const [a, b] = [...pts.values()];
      return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
    };
    const flushPinch = () => {
      const next = pinch.take();
      if (next && !rig.locked && !useLZ.getState().openModal) applyZoom(next.delta, next.point);
    };
    const offFrameInput = registerFrameInput(flushPinch);
    const onDown = (e: PointerEvent) => {
      if (isControl(e.target) || useLZ.getState().openModal || rig.locked) return;
      root.current?.focus({ preventScroll: true });
      setPointerPosition(e.clientX, e.clientY);
      flushPinch();
      clearPointerAnchor();
      clearPush();
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      rig.lastInteract = performance.now();
      if (pts.size === 1) {
        down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
        multi = false;
      } else {
        multi = true; down = null; pinch.start(pts.size === 2 ? spread() : 0);
        rig.clickSuppressedUntil = performance.now() + 450;
      }
    };
    const onMove = (e: PointerEvent) => {
      setPointerPosition(e.clientX, e.clientY);
      const p = pts.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) {
        rig.clickSuppressedUntil = performance.now() + 300;
      }
      if (pts.size === 2) {
        const d = spread();
        const mid = midpoint();
        if (mid) pinch.update(d, mid);
        rig.clickSuppressedUntil = performance.now() + 450;
      }
    };
    const end = (e: PointerEvent, tap: boolean) => {
      if (!pts.has(e.pointerId)) return;
      if (tap) flushPinch(); else pinch.clear();
      pts.delete(e.pointerId);
      if (tap && down && down.id === e.pointerId && !multi && e.button <= 0
          && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7
          && performance.now() - down.t < 350) registerTap(e.clientX, e.clientY);
      pinch.start(pts.size === 2 ? spread() : 0);
      if (pts.size === 0) { down = null; multi = false; }
    };
    const onUp = (e: PointerEvent) => end(e, true);
    const onCancel = (e: PointerEvent) => end(e, false);
    const reset = () => { pts.clear(); down = null; multi = false; pinch.clear(); };
    const preventMenu = (e: Event) => { if (!isControl(e.target)) e.preventDefault(); };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown, true);
    el.addEventListener('pointermove', onMove, true);
    // OrbitControls captures active pointers. Window cleanup also covers release outside the canvas.
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('blur', reset);
    surface?.addEventListener('blur', reset);
    el.addEventListener('contextmenu', preventMenu);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown, true);
      el.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
      window.removeEventListener('blur', reset); surface?.removeEventListener('blur', reset);
      reset(); offFrameInput();
      el.removeEventListener('contextmenu', preventMenu);
    };
  }, [box, root]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const nodes = () => getVisibleNodes(useLZ.getState().currentLevel);
    const keys = new CameraKeyState();
    const updateKeys = () => Object.assign(rig, keys.value());
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isControl(e.target) || useLZ.getState().openModal) return;
      const eng = useEngine.getState();
      const s = useLZ.getState();
      if (keys.press(e.key, e.shiftKey)) { e.preventDefault(); updateKeys(); return; }
      switch (e.key) {
        case 'Tab': {
          const list = nodes();
          if (!list.length) return;
          const cur = list.findIndex((n) => n.id === eng.kbNode);
          const next = cur === -1 ? (e.shiftKey ? list.length - 1 : 0) : cur + (e.shiftKey ? -1 : 1);
          const n = list[next];
          if (!n) { if (eng.kbNode) useEngine.setState({ kbNode: null }); return; }
          e.preventDefault();
          useEngine.setState({ kbNode: n.id });
          return;
        }
        case 'Enter': {
          const id = eng.kbNode ?? s.hoveredNode ?? s.focusedNode;
          if (!id) return;
          e.preventDefault();
          if (e.shiftKey) zoomNode(id);
          else s.focusNode(id);
          return;
        }
        case 'z': case 'Z': e.preventDefault(); zoomNode(eng.kbNode ?? s.hoveredNode ?? s.focusedNode); return;
        case '+': case '=': e.preventDefault(); applyZoom(-0.28); return;
        case '-': case '_': e.preventDefault(); applyZoom(0.28); return;
        case 'Home': case 'r': case 'R': e.preventDefault(); resetView(); return;
        default:
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (keys.release(e.key, e.shiftKey)) updateKeys();
    };
    const onBlur = () => { keys.clear(); updateKeys(); };
    el.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    el.addEventListener('blur', onBlur);
    window.addEventListener('blur', onBlur);
    return () => {
      el.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onUp);
      el.removeEventListener('blur', onBlur); window.removeEventListener('blur', onBlur);
      onBlur();
    };
  }, [root]);

  // Overlays consume Escape in capture phase. This handler only owns unhandled navigation.
  useEffect(() => {
    const onGlobal = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Backspace') return;
      if (e.defaultPrevented || isEditable(e.target) || e.repeat) return;
      const eng = useEngine.getState();
      const s = useLZ.getState();
      if (eng.drawerOpen) { e.preventDefault(); useEngine.setState({ drawerOpen: false }); return; }
      if (s.openModal) { e.preventDefault(); s.setOpenModal(null); return; }
      if (eng.kbNode) { e.preventDefault(); useEngine.setState({ kbNode: null }); return; }
      if (s.focusedNode) { e.preventDefault(); s.focusNode(null); return; }
      if (s.history.length && !rig.locked) { e.preventDefault(); s.back(); }
    };
    window.addEventListener('keydown', onGlobal);
    return () => window.removeEventListener('keydown', onGlobal);
  }, []);
}
