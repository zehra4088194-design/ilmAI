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
  const textIndex = normalizeQuestionOptions(options).findIndex((option) => option.trim().toLowerCase() === value.toLowerCase());
  return textIndex >= 0 ? textIndex : null;
}
