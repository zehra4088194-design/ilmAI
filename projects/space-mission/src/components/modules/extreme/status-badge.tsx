import { STATUS_LABEL, type Status } from "@/modules/extreme/status";

const STYLE: Record<Status, string> = {
  established: "border-giant/60 text-giant",
  strong: "border-moon/60 text-moon",
  hypothesis: "border-primary/60 text-primary",
  speculative: "border-danger/70 bg-danger/10 text-danger",
};

/** Visible status chip. Speculative things always read "Speculative / unproven". */
export function StatusBadge({ status, className = "" }: { status: Status; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none ${STYLE[status]} ${className}`}
      title={STATUS_LABEL[status]}
    >
      {status === "speculative" ? <span aria-hidden>⚠</span> : null}
      {STATUS_LABEL[status]}
    </span>
  );
}

export function ToyChip() {
  return <span className="inline-flex rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] text-muted">Toy illustration · not to scale</span>;
}
