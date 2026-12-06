/**
 * "Clean" mode for the zoom world: hides every control cluster of a scene (buttons, tabs, sliders, selects) and keeps
 * the canvas and anything that holds it. Hidden elements get data-hud="1"; the CSS rule `.apsis-clean [data-hud]` hides
 * them, so showing the controls again is just removing a class. Works for any canvas-based scene without editing it.
 */
const CONTROLS = "button, input, select, textarea, a[href], [role=tab], [role=tablist], [role=slider]";

export function startHudMarking(root: HTMLElement): () => void {
  let queued = 0;
  const apply = () => {
    queued = 0;
    const keep = new Set<Element>();
    root.querySelectorAll("canvas").forEach((c) => {
      for (let e: Element | null = c; e && e !== root; e = e.parentElement) keep.add(e);
    });
    root.querySelectorAll<HTMLElement>(CONTROLS).forEach((el) => {
      if (keep.has(el)) return; // a control that wraps the canvas: leave alone
      let top: HTMLElement = el;
      while (top.parentElement && top.parentElement !== root && !keep.has(top.parentElement)) top = top.parentElement;
      if (!keep.has(top)) top.dataset.hud = "1";
    });
  };
  const schedule = () => {
    if (!queued) {
      queued = requestAnimationFrame(apply);
    }
  };
  apply();
  const mo = new MutationObserver(schedule);
  mo.observe(root, { childList: true, subtree: true });
  return () => { mo.disconnect(); cancelAnimationFrame(queued); };
}
