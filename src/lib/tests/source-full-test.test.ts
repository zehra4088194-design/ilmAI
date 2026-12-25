// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({ tables: {} as Record<string, any[]> }));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({ from: (table: string) => {
    let rows = [...(fixture.tables[table] || [])];
    const read = () => ({ data: rows, error: null });
    const q: any = {
      select: () => q,
      eq: (k: string, v: unknown) => { rows = rows.filter(r => r[k] === v); return q; },
      in: (k: string, values: unknown[]) => { rows = rows.filter(r => values.includes(r[k])); return q; },
      is: (k: string, v: unknown) => { rows = rows.filter(r => (k === 'metadata->>duplicate_of' ? r.metadata?.duplicate_of ?? null : r[k] ?? null) === v); return q; },
      or: (exp: string) => { const [,k,v] = /^([a-z_]+)\.eq\.([^,]+),\1\.is\.null$/.exec(exp) || []; if (k) rows = rows.filter(r => r[k] == null || r[k] === v); return q; },
      order: () => q, maybeSingle: async () => ({ data: rows[0] || null, error: null }),
      range: async (a: number, b: number) => ({ data: rows.slice(a,b+1), error: null }),
      then: (resolve: any, reject: any) => Promise.resolve(read()).then(resolve, reject),
    };
    return q;
  } }),
}));
import { generateSourceFullTest, selectSourceFullTest, validateFullTestCounts } from './source-full-test';

const profile = { board: 'BISE_LHR', grade_level: 'GRADE_12' };
const options = ['One','Two','Three','Four'];
const mcq = (id: string, text: string, chapter_id = 'current') => ({id,type:'MCQ',text,options,correct_answer:0,explanation:'verified',is_verified:true,subject_id:'math',chapter_id});
const written = (id: string, text: string, type: 'SHORT' | 'LONG', chapter_id = 'current') => ({id,type,text,correct_answer:'Verified model answer',marks:type==='SHORT'?2:8,is_verified:true,subject_id:'math',chapter_id});
const chapter = (id: string, slug: string) => ({id,slug,name:id,subject_id:'math',grade_levels:[profile.grade_level],boards:[profile.board],is_active:true});

beforeEach(() => {
  fixture.tables = {
    subjects:[{id:'math',name:'Maths',grade_levels:[profile.grade_level],boards:[profile.board],is_active:true}],
    chapters:[chapter('old','legacy-maths'),chapter('current','g12-pectaa-2026-27-u01-maths')],
    questions:[
      mcq('m1','Same question?'), mcq('m2','Different question?'),
      written('s1',' same question ','SHORT'), written('l1','Explain the model','LONG'),
      mcq('old1','Old textbook only','old'), {...mcq('unverified','Unverified'),is_verified:false},
      {...mcq('dup','Duplicate source'),metadata:{duplicate_of:'m1'}},
    ],
    library_resources:[
      {id:'new-resource',subject_id:'math',chapter_id:'current',grade_level:profile.grade_level,board:profile.board},
      {id:'old-resource',subject_id:'math',chapter_id:'old',grade_level:profile.grade_level,board:profile.board},
      {id:'foreign-resource',subject_id:'math',chapter_id:'current',grade_level:profile.grade_level,board:'FBISE'},
    ],
    resource_mcq_sets:[
      {id:'r1',resource_id:'new-resource',resource_kind:'library',status:'ready',questions:[{q:'Ready source question',opts:options,correct:0,exp:'verified'}]},
      {id:'r2',resource_id:'old-resource',resource_kind:'library',status:'ready',questions:[{q:'Old resource question',opts:options,correct:0,exp:'old'}]},
      {id:'r3',resource_id:'foreign-resource',resource_kind:'library',status:'ready',questions:[{q:'Wrong board resource question',opts:options,correct:0,exp:'wrong'}]},
      {id:'r4',resource_id:'new-resource',resource_kind:'library',status:'failed',questions:[{q:'Failed source question',opts:options,correct:0,exp:'unavailable'}]},
    ],
  };
});

describe('source based full paper selection', () => {
  it('uses the global distinct-stem matcher across question types, with exact counts and valid answer keys', () => {
    const result = selectSourceFullTest(fixture.tables.questions.slice(0,4),[], {mcq:1,short:1,long:1});
    expect(result.shortages).toEqual([]);
    expect(result.selected.mcq[0]?.q).toBe('Different question?');
    expect(result.selected.short[0]?.modelAnswer).toBe('Verified model answer');
    expect(result.selected.long[0]?.marks).toBe(8);
  });
  it('generates the current full-book paper, only using ready current scoped resources for shortages', async () => {
    const paper = await generateSourceFullTest('math',null,profile,{mcq:2,short:1,long:1});
    expect(paper.source).toBe('verified-question-bank');
    expect(paper.title).toContain('Full Book');
    expect(paper.totalMarks).toBe(12);
    expect(paper.mcqs.map(q=>q.q).sort()).toEqual(['Different question?','Ready source question']);
    expect(paper.shortQs).toHaveLength(1);
    expect(paper.longQs).toHaveLength(1);
  });
  it.each([9,10])('builds Grade %s full-book tests using only the current edition, rejecting legacy chapters and ready old resource packs', async (grade) => {
    const gradeLevel = `GRADE_${grade}`;
    const scopedProfile = {...profile, grade_level:gradeLevel};
    const prefix = grade===10 ? 'g10-pectaa-2026-' : 'g9-pectaa-2026-27-';
    fixture.tables.subjects[0].grade_levels = [gradeLevel];
    fixture.tables.chapters = [ {...chapter('old','legacy-maths'),grade_levels:[gradeLevel]}, {...chapter('current',`${prefix}u01-maths`),grade_levels:[gradeLevel]} ];
    for (const r of fixture.tables.library_resources) r.grade_level = gradeLevel;
    const paper = await generateSourceFullTest('math',null,scopedProfile,{mcq:2,short:1,long:1});
    expect(paper.mcqs.map(q=>q.q).sort()).toEqual(['Different question?','Ready source question']);
    await expect(generateSourceFullTest('math','old',scopedProfile,{mcq:1,short:0,long:0})).rejects.toMatchObject({status:409});
  });
  it('rejects a historical chapter when current edition exists and reports a real shortage instead of fabricating', async () => {
    await expect(generateSourceFullTest('math','old',profile,{mcq:1,short:0,long:0})).rejects.toMatchObject({status:409});
    await expect(generateSourceFullTest('math','current',profile,{mcq:4,short:0,long:0})).rejects.toMatchObject({status:409});
  });
  it('separates marked canonical and cached numericals from Long and serves student numerical-only papers',async()=>{
    fixture.tables.questions.push({...written('num','Calculate a verified value','LONG'),question_type:'numerical'});
    fixture.tables.resource_mcq_sets[0].long_questions=[{q:'Calculate a verified value',marks:8,modelAnswer:'Verified model answer'},{q:'Work a verified problem',marks:5,modelAnswer:'Verified model answer',metadata:{original_type:'numerical'}}];
    fixture.tables.resource_mcq_sets[0].extended_questions={NUMERICAL:[{q:'A third verified numerical',marks:5,modelAnswer:'Verified model answer'}]};
    const paper=await generateSourceFullTest('math','current',profile,{mcq:0,short:0,long:1,numerical:3});
    expect(paper.longQs.filter((q:any)=>q.chapterQuestionType==='numerical')).toHaveLength(3);
    expect(paper.longQs.filter((q:any)=>!q.chapterQuestionType).map(q=>q.q)).toEqual(['Explain the model']);
    expect(new Set(paper.longQs.map(q=>q.q)).size).toBe(4);
    expect(validateFullTestCounts({mcqCount:0,shortCount:0,longCount:0,numericalCount:2})).toEqual({mcq:0,short:0,long:0,numerical:2});
  });
  it('rejects invalid and empty counts before using the bank', () => {
    expect(() => validateFullTestCounts({mcqCount:0,shortCount:0,longCount:0})).toThrow();
    expect(() => validateFullTestCounts({mcqCount:2.5,shortCount:0,longCount:0})).toThrow();
    expect(validateFullTestCounts({mcqCount:20,shortCount:8,longCount:4})).toEqual({mcq:20,short:8,long:4});
  });
});
