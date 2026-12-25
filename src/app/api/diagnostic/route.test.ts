// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const fixture = vi.hoisted(() => ({
  tables: {} as Record<string, any[]>,
  reads: [] as string[],
  inserts: [] as Array<{ table: string; value: unknown }>,
  current:vi.fn(),
  mastery: vi.fn(),
  mistake: vi.fn(),
}));
vi.mock('@/lib/curriculum/current-edition-server',()=>({currentPunjabChapterIds:fixture.current}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({
  auth: { getUser: async () => ({ data: { user: { id: 'learner' } } }) },
  from: (table: string) => makeQuery(table),
}) }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: (table: string) => makeQuery(table) }) }));
vi.mock('@/lib/learning/mastery', () => ({ recordMistakeWithRevision: fixture.mistake, updateChapterMastery: fixture.mastery }));

function makeQuery(table: string) {
  fixture.reads.push(table);
  let rows = [...(fixture.tables[table] || [])];
  const get = (row: any, name: string) => name === 'metadata->>duplicate_of' ? row.metadata?.duplicate_of : row[name];
  const q: any = {
    select: () => q,
    eq: (key: string, value: unknown) => { rows = rows.filter(row => get(row, key) === value); return q; },
    is: (key: string, value: unknown) => { rows = rows.filter(row => (get(row, key) ?? null) === value); return q; },
    in: (key: string, values: unknown[]) => { rows = rows.filter(row => values.includes(get(row, key))); return q; },
    contains: (key: string, values: unknown[]) => { rows = rows.filter(row => values.every(value => Array.isArray(row[key]) && row[key].includes(value))); return q; },
    or: (expression: string) => {
      const board = /^board\.eq\.([^,]+),board\.is\.null$/.exec(expression)?.[1];
      if (board) rows = rows.filter(row => row.board == null || row.board === board);
      return q;
    },
    order: () => q,
    range: (a:number,b:number) => Promise.resolve({data:rows.slice(a,b+1),error:null}),
    limit: (n: number) => { rows = rows.slice(0, n); return q; },
    maybeSingle: async () => ({ data: rows[0] || null, error: null }),
    insert: (value: unknown) => { fixture.inserts.push({ table, value }); return q; },
    then: (resolve: any, reject: any) => Promise.resolve({ data: rows, error: null }).then(resolve, reject),
  };
  return q;
}
import { GET, POST } from './route';

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const opts = ['a', 'b', 'c', 'd'];
const board = 'BISE_LHR';
const chapter = (id: string, grade: string, boards: string[], active = true) => ({
  id, name: id, subject_id: 'bio', grade_levels: [grade], boards, is_active: active,
});
const row = (n: number, chapterId: string) => ({
  id: uid(n), text: `Question ${n}`, options: opts, correct_answer: 0,
  explanation: 'Verified explanation', subject_id: 'bio', chapter_id: chapterId,
  is_verified: true, type: 'MCQ', subjects: { name: 'Biology' }, chapters: { name: chapterId }, metadata: {},
});
const req = (questions: string[]) => new NextRequest('http://localhost/api/diagnostic', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ answers: questions.map(questionId => ({ questionId, answer: '0' })) }),
});
beforeEach(() => {
  vi.stubEnv('SMART_SYLLABUS_ENABLED', 'true');
  fixture.current.mockReset().mockResolvedValue(null);
  fixture.reads = [];
  fixture.inserts = [];
  fixture.mastery.mockReset().mockResolvedValue(undefined);
  fixture.mistake.mockReset().mockResolvedValue(undefined);
  fixture.tables = {
    profiles: [{ id: 'learner', board, grade_level: 'GRADE_9', science_group: null, education_level: 'school' }],
    legacy_question_access: [{ id: true, enabled: true }],
    subjects: [
      { id: 'bio', name: 'Biology', boards: [board, 'FBISE'], grade_levels: ['GRADE_9', 'GRADE_10'], is_active: true },
      { id: 'other', name: 'Other board only', boards: ['FBISE'], grade_levels: ['GRADE_9'], is_active: true },
    ],
    chapters: [
      chapter('inherited9', 'GRADE_9', []),
      chapter('explicit9', 'GRADE_9', [board]),
      chapter('other9', 'GRADE_9', ['FBISE']),
      chapter('inherited10', 'GRADE_10', []),
      chapter('inactive9', 'GRADE_9', [], false),
    ],
    questions: [
      row(1, 'inherited9'), row(2, 'inherited9'), row(3, 'explicit9'), row(4, 'explicit9'),
      row(5, 'other9'), row(6, 'inactive9'),
      ...[10, 11, 12, 13, 14].map(n => row(n, 'inherited10')),
    ],
    library_resources: [
      { id: uid(100), subject_id: 'bio', chapter_id: 'inherited9', grade_level: 'GRADE_9', board: null, content_section: 'mcq' },
      { id: uid(101), subject_id: 'bio', chapter_id: 'explicit9', grade_level: 'GRADE_9', board: 'FBISE', content_section: 'mcq' },
      { id: uid(102), subject_id: 'bio', chapter_id: 'other9', grade_level: 'GRADE_9', board: null, content_section: 'mcq' },
      { id: uid(103), subject_id: 'bio', chapter_id: 'inherited9', grade_level: 'GRADE_10', board: null, content_section: 'mcq' },
    ],
    resource_mcq_sets: [100, 101, 102, 103].map(n => ({
      resource_id: uid(n), resource_kind: 'library', status: 'ready', questions: [{ q: `Resource ${n}`, opts, correct: 0, exp: 'verified' }],
    })),
    diagnostic_attempts: [],
  };
});
afterEach(() => vi.unstubAllEnvs());

describe('Diagnostic exact catalog scope', () => {
  it('loads inherited and explicitly matching chapter boards, while excluding tagged other boards, inactive and wrong grades', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    const data = (await response.json()).data;
    expect(data.questions.map((q: any) => q.id).sort()).toEqual([uid(1), uid(2), uid(3), uid(4), `resource:${uid(100)}:0`].sort());
    expect(data.shortages).toEqual([]);
  });

  it('uses mapped current roots and never includes unrelated edition rows',async()=>{
    fixture.current.mockResolvedValue(new Set(['explicit9']));
    fixture.tables.questions.push(...[30,31,32,33,34].map(n=>row(n,'explicit9')));
    const response=await GET();expect(response.status).toBe(200);
    expect((await response.json()).data.questions.every((q:any)=>q.chapterId==='explicit9')).toBe(true);
  });
  it('uses current learner grade, not the same title or chapter from another grade', async () => {
    fixture.tables.profiles[0].grade_level = 'GRADE_10';
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).data.questions.map((q: any) => q.id).sort())
      .toEqual([10,11,12,13,14].map(uid).sort());
  });

  it.each([9,10,12])('uses only current Grade %s edition for loading and grading, keeping old resources isolated', async (grade) => {
    const gradeLevel = `GRADE_${grade}`;
    const prefix = grade===10 ? 'g10-pectaa-2026-' : `g${grade}-pectaa-2026-27-`;
    fixture.tables.profiles[0].grade_level = gradeLevel;
    fixture.tables.subjects[0].grade_levels.push(gradeLevel);
    fixture.tables.chapters.push(
      { ...chapter('old-edition', gradeLevel, [board]), slug: 'legacy-biology' },
      { ...chapter('new-edition', gradeLevel, [board]), slug: `${prefix}u01-biology` },
      { ...chapter('foreign-edition', gradeLevel, ['FBISE']), slug: `${prefix}u02-foreign` },
    );
    fixture.tables.questions.push(...[20,21,22,23,24].map(n => row(n, 'new-edition')), row(25, 'old-edition'), row(26, 'foreign-edition'));
    fixture.tables.library_resources.push({ id: uid(104), subject_id: 'bio', chapter_id: 'old-edition', grade_level: gradeLevel, board, content_section: 'mcq' });
    fixture.tables.resource_mcq_sets.push({ resource_id: uid(104), resource_kind: 'library', status: 'ready', questions: [{ q: 'Old resource question', opts, correct: 0, exp: 'old edition' }] });
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).data.questions.map((q: any) => q.id).sort()).toEqual([20,21,22,23,24].map(uid).sort());
    for (const old of [uid(25), uid(26), `resource:${uid(104)}:0`]) {
      expect((await POST(req([uid(20),uid(21),uid(22),uid(23),old]))).status).toBe(409);
    }
    expect(fixture.inserts).toEqual([]);
    expect((await POST(req([20,21,22,23,24].map(uid)))).status).toBe(200);
  });

  it('requires a real board selection; no silent profile mutation or default board', async () => {
    fixture.tables.profiles[0].board = null;
    const response = await GET();
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 'DIAGNOSTIC_PROFILE_REQUIRED' });
    expect(fixture.reads).not.toContain('chapters');
    expect(fixture.inserts).toEqual([]);
    const submission = await POST(req([uid(1),uid(2),uid(3),uid(4),uid(5)]));
    expect(submission.status).toBe(400);
  });

  it('respects the explicit legacy-access switch rather than Smart mode alone', async () => {
    expect((await GET()).status).toBe(200);
    fixture.tables.legacy_question_access[0].enabled = false;
    expect((await GET()).status).toBe(409);
    expect((await POST(req([uid(1),uid(2),uid(3),uid(4),uid(5)]))).status).toBe(409);
  });

  it('grades and saves all five scoped real/resource answers together', async () => {
    const loaded = await (await GET()).json();
    const ids = loaded.data.questions.map((question: any) => question.id);
    const response = await POST(req(ids));
    expect(response.status).toBe(200);
    expect((await response.json()).data).toMatchObject({ score: 100, correct: 5, total: 5 });
    expect(fixture.inserts.filter(item => item.table === 'diagnostic_attempts')).toHaveLength(1);
    expect(fixture.mastery).toHaveBeenCalledTimes(2);
    expect(fixture.mistake).not.toHaveBeenCalled();
  });

  it('rejects a cross-grade or explicitly other-board ID at submission, without partial score or mastery changes', async () => {
    for (const foreign of [uid(5), uid(6), uid(10), `resource:${uid(101)}:0`]) {
      const response = await POST(req([uid(1), uid(2), uid(3), uid(4), foreign]));
      expect(response.status).toBe(409);
      expect((await response.json()).code).toBe('DIAGNOSTIC_SCOPE_CHANGED');
    }
    expect(fixture.inserts).toEqual([]);
    expect(fixture.mastery).not.toHaveBeenCalled();
  });

  it('rejects a source pack that changed status, and repeated submitted IDs', async () => {
    fixture.tables.resource_mcq_sets[0].status = 'failed';
    expect((await POST(req([uid(1),uid(2),uid(3),uid(4),`resource:${uid(100)}:0`]))).status).toBe(409);
    expect((await POST(req([uid(1),uid(1),uid(2),uid(3),uid(4)]))).status).toBe(400);
    expect(fixture.inserts).toEqual([]);
  });
});
