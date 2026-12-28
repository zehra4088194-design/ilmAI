import { describe, expect, it, vi } from 'vitest';
import { getLiveSessionForViewer } from './access';

function context(enrolled: boolean, array=false) {
  const klass={id:'class',name:'Mathematics',teacher_id:'teacher-owner'};
  const session={id:'session',class_id:'class',teacher_classes:array?[klass]:klass};
  const from=vi.fn((table:string)=> {
    const chain={ select:vi.fn(), eq:vi.fn(), maybeSingle:vi.fn() };
    chain.select.mockReturnValue(chain); chain.eq.mockReturnValue(chain);
    chain.maybeSingle.mockResolvedValue({data:table==='class_live_sessions'?session:(enrolled?{id:'enroll'}:null)});
    return chain;
  });
  return { from } as any;
}
describe('class teacher identity is sourced from authorized class',()=>{
  it('gives the exact owner identity to the teacher and enrolled student',async()=>{
    expect(await getLiveSessionForViewer(context(false),'session','teacher-owner')).toMatchObject({role:'teacher',teacherIdentity:'teacher-owner'});
    expect(await getLiveSessionForViewer(context(true,true),'session','student')).toMatchObject({role:'student',teacherIdentity:'teacher-owner'});
  });
  it('does not reveal classroom context to a non-member',async()=>{
    expect(await getLiveSessionForViewer(context(false),'session','outsider')).toBeNull();
  });
});
