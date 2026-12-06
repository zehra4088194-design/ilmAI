/** Shared small helpers for the classroom UI. */
export const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 text-sm hover:border-primary/50 cr-focus-ring disabled:opacity-40";
export const btnPrimary = "min-h-11 min-w-11 rounded-lg bg-primary px-3 text-sm font-medium text-primary-fg hover:opacity-90 cr-focus-ring disabled:opacity-40";
export const card = "rounded-xl border border-border bg-surface-2 p-3";

export function download(name: string, text: string, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    let ta: HTMLTextAreaElement | undefined;
    const focused = document.activeElement as HTMLElement | null;
    try {
      ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      return ok;
    } catch {
      return false;
    } finally {
      ta?.remove();
      focused?.focus?.({ preventScroll: true });
    }
  }
}

export function printHtml(html: string) {
  const f = document.createElement("iframe");
  f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(f);
  f.onload = async () => {
    try {
      await f.contentDocument?.fonts?.ready;
    } catch {
      /* ignore */
    }
    setTimeout(() => {
      f.contentWindow?.focus();
      f.contentWindow?.print();
      setTimeout(() => f.remove(), 90000);
    }, 250);
  };
  f.srcdoc = html;
}

