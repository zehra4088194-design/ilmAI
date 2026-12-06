import type { ReactNode } from "react";

export function Btn(props: {
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  const { children, onClick, active, danger, disabled, title, className } = props;
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-11 min-w-11 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
        active
          ? "border-primary bg-primary text-primary-fg"
          : danger
            ? "border-danger/60 bg-surface-2 text-danger hover:bg-surface"
            : "border-border bg-surface-2 text-fg hover:border-primary/60"
      } ${className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{title}</div>
      {children}
    </div>
  );
}

export function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-xs">
      <span className="text-muted">{label}</span>
      <span className={`font-mono tabular-nums ${warn ? "text-danger" : "text-fg"}`}>{value}</span>
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-lg border border-border bg-surface/90 p-3 backdrop-blur ${className ?? ""}`}>{children}</div>
  );
}

export const fmtInt = (n: number) => Math.round(n).toLocaleString("en-US");
