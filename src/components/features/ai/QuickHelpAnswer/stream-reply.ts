/** Coalesce network chunks into at most one scheduled display update per interval.
 * The first text appears immediately; the returned final text is always lossless.
 * Keep this local to Quick Help: no changes to API requests or credit accounting. */
export const QUICK_HELP_DISPLAY_INTERVAL_MS = 80;

export async function readQuickHelpReply(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onDisplay: (content: string) => void,
): Promise<string> {
  const decoder = new TextDecoder();
  let content = '';
  let displayed = '';
  let first = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const publish = () => {
    timer = undefined;
    if (content !== displayed) {
      displayed = content;
      onDisplay(content);
    }
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      content += decoder.decode(value, { stream: true });
      if (content === displayed) continue;
      if (first) {
        first = false;
        publish();
      } else if (timer === undefined) {
        timer = setTimeout(publish, QUICK_HELP_DISPLAY_INTERVAL_MS);
      }
    }
    content += decoder.decode();
    return content;
  } finally {
    // The caller displays the exact final reply (or an error) once, instead of
    // letting a stale timer overwrite it after completion or failure.
    if (timer !== undefined) clearTimeout(timer);
    reader.releaseLock();
  }
}
