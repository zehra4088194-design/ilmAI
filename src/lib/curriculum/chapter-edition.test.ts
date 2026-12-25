// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { preferCurrentChapterEdition, visiblePracticeChapters } from './chapter-edition';

const grade = 'GRADE_12', board = 'BISE_LHR';
const subject = (id: string) => ({ id, boards: [board], grade_levels: [grade], is_active: true });
const chapter = (id: string, subject_id: string, slug: string, extra = {}) => ({ id, subject_id, slug, boards: [board], grade_levels: [grade], is_active: true, ...extra });
const recent = chapter('new', 'math', 'g12-pectaa-2026-27-u01-mathematics');
const historic = chapter('old', 'math', 'old-mathematics');
const otherSubject = chapter('other', 'english', 'old-english');

describe('current Grade 12 edition selection', () => {
  it('selects only current chapters for a migrated subject, retaining other subjects without a current edition', () => {
    expect(preferCurrentChapterEdition([historic, recent, otherSubject], grade).map(c => c.id)).toEqual(['new', 'other']);
    expect(preferCurrentChapterEdition([historic, otherSubject], grade).map(c => c.id)).toEqual(['old', 'other']);
  });
  it('does not change other grades or mutate explicitly loaded historical rows', () => {
    const original = [historic, recent];
    expect(preferCurrentChapterEdition(original, 'GRADE_11')).toEqual(original);
    expect(original).toHaveLength(2);
  });
  it('scopes board, grade, and activation first so foreign or inactive editions cannot hide a valid historical subject', () => {
    const foreign = { ...recent, id: 'foreign', boards: ['FBISE'] };
    const inactive = { ...recent, id: 'inactive', is_active: false };
    const wrongGrade = { ...recent, id: 'wrong-grade', grade_levels: ['GRADE_11'] };
    expect(visiblePracticeChapters([historic, foreign, inactive, wrongGrade], [subject('math')], board, grade)).toEqual([historic]);
    expect(visiblePracticeChapters([historic, recent, foreign, otherSubject], [subject('math'), subject('english')], board, grade)).toEqual([recent, otherSubject]);
  });
});
