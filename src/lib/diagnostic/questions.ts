export function normalizeQuestionOptions(options: unknown): string[] {
  const text = (option: unknown) => String(option && typeof option === 'object' && 'text' in option ? option.text : option);
  if (Array.isArray(options)) return options.map(text);
  if (!options || typeof options !== 'object') return [];
  return Object.values(options as Record<string, unknown>).map(text);
}

export function normalizeChemicalFormulas(source: string): string {
  return source.replace(/(?<![\w$])(?:[A-Z][a-z]?\d*)+(?=\b)/g, (formula) => {
    if (!/\d/.test(formula)) return formula;
    const latexFormula = formula.replace(/\d+/g, (digits) => '_{' + digits + '}');
    return '$' + latexFormula + '$';
  });
}

function unwrapAnswer(answer: unknown): unknown {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return answer;
  const value = answer as Record<string, unknown>;
  return value.index ?? value.answer ?? value.value ?? value.label ?? value.id;
}

export function getCorrectOptionIndex(options: unknown, answer: unknown): number | null {
  const normalizedAnswer = unwrapAnswer(answer);
  const entries = Array.isArray(options)
    ? options.map((option, index) => [String(index), option] as const)
    : options && typeof options === 'object'
      ? Object.entries(options as Record<string, unknown>)
      : [];
  if (!entries.length) return null;

  if (typeof normalizedAnswer === 'number' && Number.isInteger(normalizedAnswer)) {
    return normalizedAnswer >= 0 && normalizedAnswer < entries.length ? normalizedAnswer : null;
  }

  const value = String(normalizedAnswer ?? '').trim();
  if (!value) return null;
  if (/^\d+$/.test(value)) {
    const index = Number(value);
    if (index >= 0 && index < entries.length) return index;
  }

  const keyIndex = entries.findIndex(([key]) => key.toLowerCase() === value.toLowerCase());
  if (keyIndex >= 0) return keyIndex;
  const labelIndex = entries.findIndex(([, option]) => option && typeof option === 'object' &&
    String((option as Record<string, unknown>).label ?? (option as Record<string, unknown>).id ?? '').toLowerCase() === value.toLowerCase());
  if (labelIndex >= 0) return labelIndex;
  if (/^[a-z]$/i.test(value)) {
    const letterIndex = value.toUpperCase().charCodeAt(0) - 65;
    if (letterIndex < entries.length) return letterIndex;
  }
  const texts = normalizeQuestionOptions(options).map(option => option.trim().normalize('NFC'));
  const normalizedValue = value.normalize('NFC');
  const exact = texts.map((option, index) => option === normalizedValue ? index : -1).filter(index => index >= 0);
  if (exact.length) return exact.length === 1 ? exact[0]! : null;
  const folded = texts.map((option, index) => option.toLowerCase() === normalizedValue.toLowerCase() ? index : -1).filter(index => index >= 0);
  return folded.length === 1 ? folded[0]! : null;
}

/** Four distinct, non-blank options and one resolvable key. Formula case
 * matters (Co and CO are not the same option). */
export function validDiagnosticMcq(options: unknown, correctAnswer: unknown): boolean {
  const raw = Array.isArray(options) ? options : options && typeof options === 'object' ? Object.values(options) : [];
  const validRaw = (value: unknown) => typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) ||
    Boolean(value && typeof value === 'object' && 'text' in value && (typeof value.text === 'string' || (typeof value.text === 'number' && Number.isFinite(value.text))));
  if (raw.length !== 4 || !raw.every(validRaw)) return false;
  const normalized = normalizeQuestionOptions(options).map(option => option.trim().normalize('NFC'));
  return normalized.length === 4 && normalized.every(Boolean) &&
    new Set(normalized).size === 4 && getCorrectOptionIndex(options, correctAnswer) !== null;
}
