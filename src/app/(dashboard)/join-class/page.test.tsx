import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
const m=vi.hoisted(()=>({role:'student',auth:vi.fn(),from:vi.fn(),eq:vi.fn(),membership:vi.fn(),live:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:m.auth},from:m.from})}));
vi.mock('next/navigation',()=>({redirect:(url:string)=>{throw new Error(url)},useRouter:()=>({refresh:vi.fn()})}));
vi.mock('../teacher/actions',()=>({joinTeacherClass:vi.fn()}));
import JoinClassPage from './page';
describe('student My Classes live-session links',()=>{
  beforeEach(()=>{
    vi.clearAllMocks();m.role='student';
    m.auth.mockResolvedValue({data:{user:{id:'own-student'}}});
    m.from.mockImplementation((table:string)=>{
      if(table==='profiles')return {select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:m.role}})})})};
      if(table==='class_enrollments')return {select:()=>({eq:m.eq.mockImplementation(()=>({order:m.membership}))})};
      if(table==='class_live_sessions')return {select:()=>({in:m.live.mockImplementation(()=>({eq:()=>({order:async()=>({data:[{id:'session-1',class_id:'class-1',title:'Active maths'}],error:null})})}))})};
      throw new Error(table);
    });
    m.membership.mockResolvedValue({data:[{class_id:'class-1',teacher_classes:{id:'class-1',name:'Mathematics'}}],error:null});
  });
  it('restricts joined class reads to the current student and exposes active class link',async()=>{
    const node=await JoinClassPage({searchParams:Promise.resolve({joined:'1'})});
    const html=renderToStaticMarkup(node);
    expect(m.eq).toHaveBeenCalledWith('student_id','own-student');
    expect(m.live).toHaveBeenCalledWith('class_id',['class-1']);
    expect(html).toContain('/live-class/session-1');
    expect(html).toContain('Join Live Class');
  });
  it('does not query any live class without a student enrollment',async()=>{
    m.membership.mockResolvedValue({data:[],error:null});
    const node=await JoinClassPage({searchParams:Promise.resolve({})});
    expect(renderToStaticMarkup(node)).toContain('You have not joined any classes');
    expect(m.live).not.toHaveBeenCalled();
  });
  it('keeps non-student users out of the student join interface',async()=>{
    m.role='teacher';
    await expect(JoinClassPage({searchParams:Promise.resolve({})})).rejects.toThrow('/dashboard');
    expect(m.membership).not.toHaveBeenCalled();
  });
});
