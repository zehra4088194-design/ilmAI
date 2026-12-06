/** Keep scientific notation in its authored order inside right-to-left prose.
 * This only marks direction; it never changes, reverses or evaluates the text.
 * See https://www.w3.org/International/articles/inline-bidi-markup/
 */
export interface DirectionalPart { text: string; ltr: boolean }

const runs = /[\p{Script=Latin}\p{Script=Greek}\p{N}][\p{Script=Latin}\p{Script=Greek}\p{N}\u2070-\u209f\u00b0\u00b1+\-−–=×*/%≈→←↔<>≤≥:._()\[\] \t]*/gu;
const trailing = /[ \t:._+\-−–=×*/≈→←↔<>≤≥]+$/u;

export function directionalParts(text: string): DirectionalPart[] {
  const parts: DirectionalPart[] = [];
  let at = 0;
  for (const match of text.matchAll(runs)) {
    const value = match[0].replace(trailing, '');
    // Brackets enclosing Urdu commentary must remain in the surrounding run.
    // Split at unmatched brackets, including an opening bracket before another
    // Latin token ("a (PSII میں ...)"). Balanced Latin parentheses stay together.
    const outside = new Set<number>();
    for (const [open, close] of [['(', ')'], ['[', ']']]) {
      const stack: number[] = [];
      for (let i = 0; i < value.length; i++) {
        if (value[i] === open) stack.push(i);
        else if (value[i] === close && stack.pop() === undefined) outside.add(i);
      }
      stack.forEach((i) => outside.add(i));
    }
    const cuts = [-1, ...[...outside].sort((a, b) => a - b), value.length];
    for (let i = 0; i < cuts.length - 1; i++) {
      const start = cuts[i] + 1, raw = value.slice(start, cuts[i + 1]);
      const chunk = raw.trimStart().replace(trailing, '');
      if (!/[\p{Script=Latin}\p{Script=Greek}\p{N}]/u.test(chunk)) continue;
      const offset = match.index + start + raw.length - raw.trimStart().length;
      if (offset > at) parts.push({ text: text.slice(at, offset), ltr: false });
      parts.push({ text: chunk, ltr: true });
      at = offset + chunk.length;
    }
  }
  if (at < text.length) parts.push({ text: text.slice(at), ltr: false });
  return parts;
}
