// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from 'vitest';
const m=vi.hoisted(()=>({create:vi.fn(),context:vi.fn(),organization:vi.fn(),permission:vi.fn(),redirect:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:m.create}));
vi.mock('./access',()=>({getSchoolContext:m.context,getActiveSchoolOrganizationId:m.organization,hasSchoolPermission:m.permission}));
vi.mock('next/navigation',()=>({redirect:m.redirect}));
import {getOwnSchoolStudentRecord,updateSchoolStudentRecord,saveSchoolStudentRecord} from './student-record';

const ownRecord={student_id:'self',student_phone:'my-number',guardian_phone_on_file:true,emergency_contact_phone_on_file:true,is_profile_complete:false};
function makeClient(record:any=ownRecord){
 const q:any={eq:vi.fn(()=>q),select:vi.fn(()=>q),single:vi.fn().mockResolvedValue({data:{id:'record',is_profile_complete:false},error:null}),maybeSingle:vi.fn().mockResolvedValue({data:{id:'record'},error:null})};
 const from=vi.fn().mockReturnValue({update:vi.fn((_value:unknown)=>q),insert:vi.fn((_value:unknown)=>q),select:vi.fn(()=>q)});
 return {auth:{getUser:vi.fn().mockResolvedValue({data:{user:{id:'self'}}})},rpc:vi.fn().mockResolvedValue({data:record,error:null}),from,q};
}
beforeEach(()=>{vi.clearAllMocks();m.context.mockResolvedValue({organization:{id:'org'},membership:{member_role:'student'}});m.organization.mockResolvedValue('org');m.permission.mockReturnValue(false)});
describe('private student record compatibility',()=>{
 it('reads authenticated self RPC without a caller-supplied student id or raw table projection',async()=>{
   const db=makeClient();m.create.mockResolvedValue(db);
   expect(await getOwnSchoolStudentRecord('org')).toEqual(ownRecord);
   expect(db.rpc).toHaveBeenCalledExactlyOnceWith('get_my_school_student_record',{p_organization_id:'org'});
   expect(db.from).not.toHaveBeenCalled();expect(ownRecord).not.toHaveProperty('guardian_phone');
 });
 it('fails closed on a mismatched RPC subject',async()=>{
   const db=makeClient({...ownRecord,student_id:'other'});m.create.mockResolvedValue(db);
   expect(await getOwnSchoolStudentRecord('org')).toBeNull();
 });
 it('existing guardian/emergency numbers stay private and are not cleared by blank form fields',async()=>{
   const db=makeClient();m.create.mockResolvedValue(db);const form=new FormData();form.set('student_phone','self-new');form.set('guardian_phone','');form.set('emergency_contact_phone','');
   await updateSchoolStudentRecord(form);
   const update=db.from.mock.results[0].value.update;
   expect(update).toHaveBeenCalledWith(expect.objectContaining({student_phone:'self-new'}));
   const payload=update.mock.calls[0][0];
   expect(payload).not.toHaveProperty('guardian_phone');expect(payload).not.toHaveProperty('emergency_contact_phone');
   expect(db.q.eq).toHaveBeenCalledWith('student_id','self');
   expect(db.q.select).toHaveBeenCalledWith('id,is_profile_complete');
 });
 it('existing administrative save uses RLS-checked update and never raw wildcard returning',async()=>{
   const db=makeClient();
   await saveSchoolStudentRecord(db,'org','student',{student_phone:'number-on-file'});
   const write=db.from.mock.results[1].value.update;
   expect(write).toHaveBeenCalledWith(expect.objectContaining({student_id:'student',student_phone:'number-on-file'}));
   expect(db.q.select).toHaveBeenCalledWith('id,is_profile_complete');
 });
});
