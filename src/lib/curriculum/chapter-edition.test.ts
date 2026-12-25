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

describe('current Grade 9 edition selection', () => {
  const grade9 = 'GRADE_9';
  const current = chapter('cs-new', 'cs', 'g9-pectaa-2026-27-u01-computer-science', {grade_levels:[grade9]});
  const old = chapter('cs-old', 'cs', 'old-computer-science', {grade_levels:[grade9]});
  const other = chapter('english-old', 'english', 'old-english', {grade_levels:[grade9]});
  const cs = {...subject('cs'),grade_levels:[grade9]};
  const english = {...subject('english'),grade_levels:[grade9]};
  it('uses the nine-unit current CS edition only for subjects with a Grade 9 marker and preserves unmarked subjects', () => {
    expect(preferCurrentChapterEdition([old,current,other],grade9)).toEqual([current,other]);
    expect(preferCurrentChapterEdition([old,other],grade9)).toEqual([old,other]);
    expect(preferCurrentChapterEdition([old,recent,other],grade9)).toEqual([old,recent,other]);
    for (const otherGrade of ['GRADE_10','GRADE_11']) expect(preferCurrentChapterEdition([old,current,other],otherGrade)).toEqual([old,current,other]);
  });
  it('keeps an old subject usable until a current edition is active in the same board and grade', () => {
    const foreign = {...current,boards:['FBISE']};
    const inactive = {...current,is_active:false};
    const wrongGrade = {...current,grade_levels:['GRADE_12']};
    expect(visiblePracticeChapters([old,foreign,inactive,wrongGrade,other],[cs,english],board,grade9)).toEqual([old,other]);
    expect(visiblePracticeChapters([old,current,other],[cs,english],board,grade9)).toEqual([current,other]);
  });
});

describe('current Grade 10 edition selection', () => {
  const grade10 = 'GRADE_10';
  const bioCurrent = chapter('bio-new', 'bio', 'g10-pectaa-2026-u01-biology', {grade_levels:[grade10]});
  const bioNewer = chapter('bio-newer', 'bio', 'g10-pectaa-2026-27-u02-biology', {grade_levels:[grade10]});
  const bioOld = chapter('bio-old', 'bio', 'old-biology', {grade_levels:[grade10]});
  const mathOld = chapter('math-old', 'math', 'old-maths', {grade_levels:[grade10]});
  const bio = {...subject('bio'),grade_levels:[grade10]};
  const math = {...subject('math'),grade_levels:[grade10]};
  it('prefers the explicitly marked Biology edition without changing other Class 10 subjects', () => {
    expect(preferCurrentChapterEdition([bioOld,bioCurrent,bioNewer,mathOld],grade10)).toEqual([bioCurrent,bioNewer,mathOld]);
    expect(preferCurrentChapterEdition([bioOld,mathOld],grade10)).toEqual([bioOld,mathOld]);
    expect(preferCurrentChapterEdition([bioOld,recent,mathOld],grade10)).toEqual([bioOld,recent,mathOld]);
    expect(preferCurrentChapterEdition([bioOld,bioCurrent,mathOld],'GRADE_11')).toEqual([bioOld,bioCurrent,mathOld]);
  });
  it('requires an active same-board Grade 10 marker before excluding old chapters', () => {
    expect(visiblePracticeChapters([bioOld,{...bioCurrent,boards:['FBISE']},{...bioNewer,is_active:false},mathOld],[bio,math],board,grade10)).toEqual([bioOld,mathOld]);
    expect(visiblePracticeChapters([bioOld,bioCurrent,bioNewer,mathOld],[bio,math],board,grade10)).toEqual([bioCurrent,bioNewer,mathOld]);
  });
});
