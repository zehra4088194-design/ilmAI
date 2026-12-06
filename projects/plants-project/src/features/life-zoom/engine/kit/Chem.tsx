/** Renders a plain formula with proper subscripts: <Chem f="CO2" /> → CO₂. (Prefer typing unicode directly.) */
const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
export const chem = (f: string) => f.replace(/(?<=[A-Za-z)])(\d+)/g, (d) => [...d].map((c) => SUB[c] ?? c).join(''));
export function Chem({ f }: { f: string }) { return <span dir="ltr">{chem(f)}</span>; }
