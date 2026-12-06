import { Suspense, lazy, type ComponentType } from "react";

/**
 * Code-split a scene or panel and give it its own Suspense boundary. The shared modules dock renders
 * `Component` without a boundary, so a bare React.lazy would suspend the whole app.
 */
export function splitComponent<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, label: string): ComponentType<P> {
  const Lazy = lazy(load);
  function Split(props: P) {
    return (
      <Suspense fallback={<div className="flex h-full min-h-24 items-center justify-center bg-[#05070a] p-6 text-sm text-muted">Loading {label}…</div>}>
        <Lazy {...(props as P & object)} />
      </Suspense>
    );
  }
  return Split;
}
