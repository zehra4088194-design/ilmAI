// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  subject: vi.fn(),
  chapters: vi.fn(), current:vi.fn(),
}));
vi.mock('@/lib/curriculum/current-edition-server',()=>({currentPunjabChapterIds:db.current}));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      const query = {
        select: () => query, eq: () => query,
        maybeSingle: db.subject, order: db.chapters,
      };
      return query;
    },
  }),
}));
import { validateStudentChapterScope } from './student-chapter-scope';

const profile = { grade_level: 'GRADE_12', board: 'BISE_LHR' };
const chapter = (id: string, slug: string, extra = {}) => ({ id, subject_id: 'math', slug, grade_levels: [profile.grade_level], boards: [profile.board], is_active: true, ...extra });

beforeEach(() => {
  db.current.mockReset().mockResolvedValue(null);
  db.subject.mockReset().mockResolvedValue({ data: { id: 'math', grade_levels: [profile.grade_level], boards: [profile.board], is_active: true }, error: null });
  db.chapters.mockReset().mockResolvedValue({ data: [chapter('old', 'legacy'), chapter('new', 'g12-pectaa-2026-27-u01-test')], error: null });
});

describe('learner chapter test API scope', () => {
  it('validates the exact current chapter for the stored profile, rejects old and foreign IDs', async () => {
    await expect(validateStudentChapterScope('math', 'new', profile)).resolves.toEqual({ board: profile.board, gradeLevel: profile.grade_level });
    await expect(validateStudentChapterScope('math', 'old', profile)).rejects.toMatchObject({ status: 409 });
    await expect(validateStudentChapterScope('math', 'foreign', profile)).rejects.toMatchObject({ status: 409 });
  });
  it.each([9,10])('validates Grade %s current markers and rejects historical selectors only when a current marker exists', async (grade) => {
    const gradeLevel = `GRADE_${grade}`;
    const scopedProfile = { ...profile, grade_level: gradeLevel };
    const prefix = grade===10 ? 'g10-pectaa-2026-' : 'g9-pectaa-2026-27-';
    db.subject.mockResolvedValue({ data: { id:'math', grade_levels:[gradeLevel], boards:[scopedProfile.board], is_active:true }, error:null });
    db.chapters.mockResolvedValue({ data: [chapter('old','legacy',{grade_levels:[gradeLevel]}),chapter('new',`${prefix}u01-test`,{grade_levels:[gradeLevel]})], error:null });
    await expect(validateStudentChapterScope('math','new',scopedProfile)).resolves.toEqual({board:scopedProfile.board,gradeLevel});
    await expect(validateStudentChapterScope('math','old',scopedProfile)).rejects.toMatchObject({status:409});
  });
  it('allows legacy for an unmigrated subject; an inactive or foreign-board current row does not hide it', async () => {
    db.chapters.mockResolvedValue({ data: [chapter('old', 'legacy'), chapter('foreign', 'g12-pectaa-2026-27-u01-test', { boards: ['FBISE'] })], error: null });
    await expect(validateStudentChapterScope('math', 'old', profile)).resolves.toEqual({ board: profile.board, gradeLevel: profile.grade_level });
  });
  it('uses authoritative mapped current chapters rather than an older slug or arbitrary board tags',async()=>{
    db.current.mockResolvedValue(new Set(['new']));
    db.chapters.mockResolvedValue({data:[chapter('old','g12-pectaa-2026-27-old'),chapter('new','official-new',{boards:['BISE_RWP']})],error:null});
    await expect(validateStudentChapterScope('math','new',profile)).resolves.toEqual({board:profile.board,gradeLevel:profile.grade_level});
    await expect(validateStudentChapterScope('math','old',profile)).rejects.toMatchObject({status:409});
  });
  it('fails closed on missing profile and on unavailable database', async () => {
    await expect(validateStudentChapterScope('math', 'new', null)).rejects.toMatchObject({ status: 400 });
    db.chapters.mockResolvedValue({ data: null, error: { message: 'unavailable' } });
    await expect(validateStudentChapterScope('math', 'new', profile)).rejects.toMatchObject({ status: 503 });
  });
});
