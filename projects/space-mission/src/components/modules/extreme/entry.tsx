import { Suspense, lazy } from "react";

const Scene = lazy(() => import("./extreme-scene"));
const Panel = lazy(() => import("./extreme-panel"));
const loading = <div className="grid h-full min-h-40 place-items-center text-sm text-muted">Loading extreme physics…</div>;

/** Thin wrappers so the heavy UI is code-split and the module index stays JSX-free. */
export function ExtremeSceneEntry(props: { onExit: () => void }) {
  return (
    <Suspense fallback={loading}>
      <Scene {...props} />
    </Suspense>
  );
}
export function ExtremePanelEntry(props: { onClose: () => void }) {
  return (
    <Suspense fallback={loading}>
      <Panel {...props} />
    </Suspense>
  );
}
