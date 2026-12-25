// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { validDiagnosticMcq, getCorrectOptionIndex } from './questions';
import { diagnosticChapterVisible } from './scope';
describe('Diagnostic option and chapter scope rules', () => {
  it('preserves different chemical formula case and resolves an exact text key', () => {
    const options = ['CO', 'Co', 'CO2', 'O2'];
    expect(validDiagnosticMcq(options, 'Co')).toBe(true);
    expect(getCorrectOptionIndex(options, 'Co')).toBe(1);
    expect(getCorrectOptionIndex(options, 'co')).toBeNull();
    expect(validDiagnosticMcq(['a', 'a', 'b', 'c'], 0)).toBe(false);
    expect(validDiagnosticMcq([null, 'a', 'b', 'c'], 0)).toBe(false);
  });
  it('allows inherited chapter board only inside the selected subject and grade, not explicit other boards', () => {
    const base = { id: 'chapter', subject_id: 'subject', grade_levels: ['GRADE_9'], is_active: true };
    const subjects = new Set(['subject']);
    expect(diagnosticChapterVisible({ ...base, boards: [] }, subjects, 'BISE_LHR', 'GRADE_9')).toBe(true);
    expect(diagnosticChapterVisible({ ...base, boards: ['BISE_LHR'] }, subjects, 'BISE_LHR', 'GRADE_9')).toBe(true);
    expect(diagnosticChapterVisible({ ...base, boards: ['FBISE'] }, subjects, 'BISE_LHR', 'GRADE_9')).toBe(false);
    expect(diagnosticChapterVisible({ ...base, grade_levels: [] }, subjects, 'BISE_LHR', 'GRADE_9')).toBe(false);
    expect(diagnosticChapterVisible({ ...base, grade_levels: ['GRADE_10'] }, subjects, 'BISE_LHR', 'GRADE_9')).toBe(false);
    expect(diagnosticChapterVisible({ ...base, subject_id: 'other', boards: [] }, subjects, 'BISE_LHR', 'GRADE_9')).toBe(false);
  });
});
