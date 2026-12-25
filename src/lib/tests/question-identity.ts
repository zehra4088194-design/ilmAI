/** Keep exact source text untouched. Ordinary questions are identified by their
 * normalized stem even across written/MCQ types. A small class of spelling
 * exercises intentionally repeats the same instruction: their four answer
 * choices, not the instruction, identify the exercise.
 */
function normalizedStem(text: string) {
  return text.normalize('NFC').toLowerCase().replace(/\s+/gu, ' ').trim().replace(/[?؟]+$/u, '').trim();
}
function optionTexts(raw: unknown): string[] | null {
  const values = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : [];
  if (values.length !== 4) return null;
  const options: string[] = [];
  for (const value of values) {
    const text = value && typeof value === 'object' && 'text' in value ? value.text : value;
    if (typeof text !== 'string' || !text.trim()) return null;
    options.push(text.normalize('NFC').replace(/\s+/gu, ' ').trim());
  }
  // Case may be the assessed distinction; preserve it as well as diacritics.
  return new Set(options).size === 4 ? options : null;
}

export function questionIdentity(text: string, rawOptions?: unknown): string {
  const stem = normalizedStem(text);
  if (!stem) return '';
  const options = optionTexts(rawOptions);
  // Recognize only an explicit spelling instruction. Do not
  // extend option-based identity to arbitrary substantive question wording.
  const spellingPrompt = /^choose (?:the )?correctly (?:spelled|spelt) word$/.test(stem.replace(/[:.!؟?]+$/u, '').trim());
  if (options && spellingPrompt && options.every(o => /^[A-Za-z][A-Za-z'’\-]*$/u.test(o))) {
    const folded = options.map(option => option.toLowerCase());
    // Fold case only if it does not erase an assessed option distinction.
    const identityOptions = new Set(folded).size === 4 ? folded : options;
    return `spelling:${JSON.stringify([...identityOptions].sort())}`;
  }
  return `stem:${stem}`;
}

export function paperQuestionIdentity(item: { q: string; opts?: unknown; options?: unknown }): string {
  return questionIdentity(item.q, item.opts ?? item.options);
}
