/** Native first-submission-only helper. Existing website resubmission behavior remains
 * unchanged. Every query and insert uses the authenticated student's RLS client;
 * the existing assignment/student UNIQUE constraints arbitrate concurrent requests. */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Input={kind:'school'|'college';organizationId:string;sectionId:string;assignmentId:string;text:string};
type Result={status:number;body:Record<string,unknown>;teacherId?:string;title?:string;kind?:Input['kind']};
export function parseNativeWrittenAssignment(value:unknown):Input|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const input=value as Record<string,unknown>,fields=['kind','organizationId','sectionId','assignmentId','text'];
 if(Object.keys(input).some(key=>!fields.includes(key))||fields.some(key=>typeof input[key]!=='string'))return null;
 const {kind,organizationId,sectionId,assignmentId,text}=input as Input;
 const response=text.trim();
 if((kind!=='school'&&kind!=='college')||![organizationId,sectionId,assignmentId].every(id=>UUID.test(id))||!response||response.length>20000)return null;
 return {kind,organizationId,sectionId,assignmentId,text:response};
}
export async function submitNativeWrittenAssignment(db:any,userId:string,input:Input):Promise<Result>{
 if(!UUID.test(userId))return {status:401,body:{error:'Login required.'}};
 const {kind,organizationId,sectionId,assignmentId,text}=input;
 const table=kind==='school'?'school_homework':'college_assignments';
 const submissions=kind==='school'?'school_homework_submissions':'college_assignment_submissions';
 const fk=kind==='school'?'homework_id':'assignment_id';
 const membership=await db.from(kind+'_memberships').select('id').eq('organization_id',organizationId)
  .eq('profile_id',userId).eq('member_role','student').eq('status','active').limit(1).maybeSingle();
 if(membership.error)return {status:503,body:{error:'Unable to verify membership.'}};
 if(!membership.data)return {status:403,body:{error:'Active student membership required.'}};
 const enrollment=await db.from(kind+'_enrollments').select('section_id').eq('organization_id',organizationId)
  .eq('student_id',userId).eq('section_id',sectionId).eq('status','active').limit(1).maybeSingle();
 if(enrollment.error)return {status:503,body:{error:'Unable to verify enrollment.'}};
 if(!enrollment.data)return {status:403,body:{error:'Active enrollment in this class required.'}};
 const assignment=await db.from(table).select('id,title,created_by').eq('id',assignmentId)
  .eq('organization_id',organizationId).eq('section_id',sectionId).maybeSingle();
 if(assignment.error)return {status:503,body:{error:'Unable to load assignment.'}};
 if(!assignment.data)return {status:404,body:{error:'Assignment not found in your class.'}};
 // Deliberately INSERT, never UPSERT or UPDATE. A cross-device duplicate cannot replace text,
 // file, grade or feedback. RLS independently verifies own student identity on the write.
 const saved=await db.from(submissions).insert({organization_id:organizationId,[fk]:assignmentId,
   student_id:userId,submission_text:text,submitted_at:new Date().toISOString()}).select('id,submitted_at').single();
 if(saved.error?.code==='23505')return {status:409,body:{error:'A response already exists. Refresh to view it.'}};
 if(saved.error?.code==='42501')return {status:403,body:{error:'Submission is not authorized.'}};
 if(saved.error||!saved.data)return {status:503,body:{error:'Submission could not be confirmed. Refresh before retrying.'}};
 return {status:200,body:{submitted:true,submission:saved.data},teacherId:UUID.test(assignment.data.created_by||'')?assignment.data.created_by:undefined,title:String(assignment.data.title||'Assignment'),kind};
}
