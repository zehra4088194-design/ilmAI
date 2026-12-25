import { describe, expect, it, vi } from 'vitest';
import { getStudentCompletionState, saveMissingStudentProfile } from './student-profile-completion';

const student = { role: 'student', gender: null, grade_level: null, early_learning_class: null, education_level: 'school',
  university_program: null, university_semester: null, date_of_birth: null, gender_changed_at: null };

function fake(profile: any, options: { school?: any[]; college?: any[]; error?: boolean; stale?: boolean } = {}) {
  const update = vi.fn();
  const write = { eq: vi.fn(), is: vi.fn(), select: vi.fn(), maybeSingle: vi.fn(async () => ({ data: options.stale ? null : { id: 'u1' }, error: null })) };
  for (const method of ['eq','is','select'] as const) write[method].mockReturnValue(write);
  update.mockReturnValue(write);
  const db = {
    from(table: string) {
      if(table === 'profiles') return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile, error: options.error ? 'error' : null }) }) }), update };
      const membership = { select: () => ({ eq: () => ({ eq: async () => ({ data: table === 'school_memberships' ? options.school ?? [] : options.college ?? [], error: null }) }) }) };
      return membership;
    }
  } as any;
  return { db, update, write };
}

describe('server-side profile completion', () => {
  it('fails closed for missing/unavailable profiles, but leaves non-students and active institution staff exempt', async () => {
    expect((await getStudentCompletionState(fake(null).db,'u1')).status).toBe('missing');
    expect((await getStudentCompletionState(fake(student,{error:true}).db,'u1')).status).toBe('unavailable');
    expect((await getStudentCompletionState(fake({...student,role:'parent'}).db,'u1')).status).toBe('complete');
    expect(await getStudentCompletionState(fake(student,{school:[{member_role:'teacher'}]}).db,'u1')).toMatchObject({status:'complete',exempt:true});
    expect(await getStudentCompletionState(fake(student,{school:[{member_role:'student'}]}).db,'u1')).toMatchObject({status:'required',needsClass:true,needsGender:true});
  });
  it('requires both genuinely missing values, and never writes an invalid value', async () => {
    const a=fake(student);
    for(const input of [{},{gender:'boy'},{gender:'bad',study:{mode:'grade',grade:'GRADE_9'}},{gender:'boy',study:{mode:'grade',grade:'FAKE'}}]) {
      expect(await saveMissingStudentProfile(a.db,'u1',input)).toMatchObject({success:false,status:400});
    }
    expect(a.update).not.toHaveBeenCalled();
    expect(await saveMissingStudentProfile(a.db,'u1',{gender:'boy',study:{mode:'grade',grade:'A_LEVEL'}})).toEqual({success:true});
    expect(a.update).toHaveBeenCalledWith(expect.objectContaining({gender:'boy',grade_level:'A_LEVEL',education_level:'college',onboarding_completed:true}));
    expect(a.update.mock.calls[0][0]).not.toHaveProperty('board');
  });
  it('keeps already saved class/gender and partial university values intact', async () => {
    const a=fake({...student,grade_level:'GRADE_10'});
    await saveMissingStudentProfile(a.db,'u1',{gender:'girl',study:{mode:'grade',grade:'GRADE_12'}});
    expect(a.update.mock.calls[0][0]).not.toHaveProperty('grade_level');
    const b=fake({...student,gender:'girl',education_level:'university',university_program:'Existing program'});
    await saveMissingStudentProfile(b.db,'u1',{gender:'boy',study:{mode:'university',program:'Different program',semester:'Semester 2'}});
    expect(b.update.mock.calls[0][0]).not.toHaveProperty('gender');
    expect(b.update.mock.calls[0][0]).not.toHaveProperty('university_program');
    expect(b.update.mock.calls[0][0]).toHaveProperty('university_semester','Semester 2');
    const c=fake({...student,gender:'girl',grade_level:'GRADE_9'});
    expect(await saveMissingStudentProfile(c.db,'u1',{gender:'boy'})).toEqual({success:true});
    expect(c.update).not.toHaveBeenCalled();
  });
  it('records lower classes without falsifying the high-school grade and rejects non-enrollment for unsupported ages',async()=>{
    const kid=fake({...student,date_of_birth:'2024-01-01'});
    expect(await saveMissingStudentProfile(kid.db,'u1',{gender:'girl',study:{mode:'early',earlyClass:'NOT_ENROLLED'}})).toEqual({success:true});
    expect(kid.update.mock.calls[0][0]).toHaveProperty('early_learning_class','NOT_ENROLLED');
    expect(kid.update.mock.calls[0][0]).not.toHaveProperty('grade_level');
    const other=fake(student);
    expect(await saveMissingStudentProfile(other.db,'u1',{gender:'girl',study:{mode:'early',earlyClass:'NOT_ENROLLED'}})).toMatchObject({success:false,status:400});
  });
  it('rejects a concurrent profile change instead of overwriting it',async()=>{
    const a=fake(student,{stale:true});
    expect(await saveMissingStudentProfile(a.db,'u1',{gender:'boy',study:{mode:'grade',grade:'GRADE_9'}})).toMatchObject({success:false,status:409});
    expect(a.write.is).toHaveBeenCalledWith('gender',null);
    expect(a.write.is).toHaveBeenCalledWith('grade_level',null);
  });
});
