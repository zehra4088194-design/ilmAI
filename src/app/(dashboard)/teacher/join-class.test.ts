// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({auth:vi.fn(),selfFrom:vi.fn(),serviceFrom:vi.fn(),limit:vi.fn(),rate:vi.fn(),revalidate:vi.fn(),redirect:vi.fn((url:string)=>{throw new Error(url);})}));
vi.mock('next/navigation',()=>({redirect:m.redirect}));vi.mock('next/cache',()=>({revalidatePath:m.revalidate}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:m.auth},from:m.selfFrom})}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:m.serviceFrom})}));
vi.mock('@/lib/rate-limit',()=>({checkDailyLimit:m.rate}));vi.mock('@/lib/teacher/capacity',()=>({getTeacherStudentLimit:m.limit,getTeacherClassroomLimit:vi.fn(),getTeacherUsage:vi.fn()}));
vi.mock('@/lib/ai/gateway',()=>({gatewayChat:vi.fn()}));vi.mock('@/lib/platform-settings/server',()=>({resolveAiRoutingProvider:vi.fn()}));
vi.mock('@/lib/notifications/preferences',()=>({createNotificationsIfEnabled:vi.fn()}));vi.mock('@/lib/live-classes/livekit',()=>({getLiveClassRoomServiceClient:vi.fn()}));vi.mock('@/lib/syllabus/policy',()=>({smartSyllabusEnabled:vi.fn(),syllabusRequiredMessage:vi.fn()}));
import {joinTeacherClass} from './actions';
const student='10000000-0000-4000-8000-000000000001',teacher='20000000-0000-4000-8000-000000000001',classId='30000000-0000-4000-8000-000000000001';
let ownRole='student';const q=(data:any,error:any=null)=>{const c:any={select:vi.fn(()=>c),eq:vi.fn(()=>c),in:vi.fn(async()=>({data,error})),maybeSingle:vi.fn(async()=>({data,error})),upsert:vi.fn(async()=>({error})),then:(yes:any)=>Promise.resolve({data,error}).then(yes)};return c;};
const input=(code='abc123')=>{const f=new FormData();f.set('join_code',code);return f;};
beforeEach(()=>{vi.clearAllMocks();ownRole='student';m.auth.mockResolvedValue({data:{user:{id:student}}});m.selfFrom.mockImplementation(()=>q({role:ownRole}));m.rate.mockResolvedValue({success:true});m.limit.mockResolvedValue(10);m.serviceFrom.mockImplementation((table:string)=>q(table==='profiles'?{role:'teacher',subscription_tier:'PRO',subscription_expires_at:null}:table==='class_enrollments'?[]:[{id:classId}]));m.serviceFrom.mockReturnValueOnce(q({id:classId,teacher_id:teacher}));});
describe('explicit class-code enrollment',()=>{
 it('uses service-role exact code only after student identity and rate check, not wider class directory',async()=>{await expect(joinTeacherClass(input())).rejects.toThrow('/join-class?joined=1');expect(m.selfFrom).toHaveBeenCalledExactlyOnceWith('profiles');expect(m.rate).toHaveBeenCalledWith(student,'erp_mutation:join-teacher-class',15);const lookup=m.serviceFrom.mock.results[0].value;expect(lookup.eq).toHaveBeenCalledWith('join_code','ABC123');const insert=m.serviceFrom.mock.results.at(-1)!.value;expect(insert.upsert).toHaveBeenCalledWith({class_id:classId,student_id:student},{onConflict:'class_id,student_id'});});
 it('teacher cannot enroll another profile or bypass a student-initiated join',async()=>{ownRole='teacher';await expect(joinTeacherClass(input())).rejects.toThrow('student-only');expect(m.serviceFrom).not.toHaveBeenCalled();});
 it('rejects malformed or rate-limited code before privileged lookup',async()=>{await expect(joinTeacherClass(input('invalid!'))).rejects.toThrow('not-found');expect(m.serviceFrom).not.toHaveBeenCalled();m.rate.mockResolvedValueOnce({success:false});await expect(joinTeacherClass(input())).rejects.toThrow('rate-limit');expect(m.serviceFrom).not.toHaveBeenCalled();});
});
