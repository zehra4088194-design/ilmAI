/** Keep the last canvas frame during a scale crossfade; only the entering scene needs to run. */
export function observeSceneActivity(canvas: HTMLCanvasElement, listener: (active: boolean) => void): () => void {
  const layers: HTMLElement[] = [];
  for (let node = canvas.parentElement; node; node = node.parentElement) {
    if (node.matches(".apsis-world-layer, .apsis-layer")) layers.push(node);
  }
  let previous: boolean | undefined;
  const update = () => {
    const active = !document.hidden && document.documentElement.dataset.apsisClassroom !== "true" && !layers.some((layer) => layer.dataset.apsisPaused === "true");
    if (active !== previous) {
      previous = active;
      listener(active);
    }
  };
  const observer = new MutationObserver(update);
  for (const layer of layers) observer.observe(layer, { attributes: true, attributeFilter: ["data-apsis-paused"] });
  document.addEventListener("visibilitychange", update);
  window.addEventListener("apsis:classroom-visibility", update);
  update();
  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", update);
    window.removeEventListener("apsis:classroom-visibility", update);
  };
}
