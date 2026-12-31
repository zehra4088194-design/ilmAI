/** Student-only native institution resource catalog and authorized document lookup.
 * No source URLs are returned to the catalog client. No arbitrary or cross-tenant R2
 * key is delegated to the storage service. Approved Drive PDFs can be streamed. */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIS=['student','students','all','public'];
type Kind='school'|'college';
export type LibraryInput={kind:Kind;organizationId:string;resourceId?:string;mode:'light'|'dark'};
type Section={id:string;class_id:string};
export function institutionLibraryInput(value:unknown,document:boolean):LibraryInput|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const obj=value as Record<string,unknown>;
 if(Object.keys(obj).some(key=>!['kind','organizationId','resourceId','mode'].includes(key)))return null;
 const {kind,organizationId,resourceId,mode}=obj;
 if((kind!=='school'&&kind!=='college')||typeof organizationId!=='string'||!UUID.test(organizationId))return null;
 if(document&&(typeof resourceId!=='string'||!UUID.test(resourceId)))return null;
 if(!document&&resourceId!=null)return null;
 return {kind,organizationId,resourceId:document?String(resourceId):undefined,mode:mode==='dark'?'dark':'light'};
}
export function approvedInstitutionPdf(source:unknown):string|null{
 if(typeof source!=='string'||source.length>2048)return null;
 try{const url=new URL(source);
  if(url.protocol!=='https:'||url.hostname!=='drive.google.com'||url.port||url.username||url.password)return null;
  if(!/^\/file\/d\/[A-Za-z0-9_-]+(?:\/(?:view|preview))?\/?$/.test(url.pathname)
    &&!(url.pathname==='/uc'&&/^[A-Za-z0-9_-]+$/.test(url.searchParams.get('id')||'')))return null;
  return url.toString();
 }catch{return null;}
}
export function schoolResourceAllowed(row:any,org:string,sections:Section[]):boolean{
 return row.organization_id===org&&['active','published'].includes(row.status)&&VIS.includes(row.visibility)&&sections.some(s=>(!row.class_id||row.class_id===s.class_id)&&(!row.section_id||row.section_id===s.id));
}
const normalize=(v:unknown)=>typeof v==='string'?v.trim().toLowerCase():'';
export function collegeResourceAllowed(row:any,org:string,profile:any):boolean{
 return row.college_id===org&&profile.college_id===org&&[[row.stream,profile.university_stream],[row.degree_name,profile.university_degree],[row.semester,profile.university_semester]].every(([required,actual])=>!normalize(required)||normalize(required)===normalize(actual));
}
const source=(row:any,mode:'light'|'dark')=>approvedInstitutionPdf(mode==='dark'?row.dark_file_url||row.file_url||row.light_file_url:row.light_file_url||row.file_url||row.dark_file_url);
type Result={status:number;body:Record<string,unknown>;sourceUrl?:string};
export async function institutionLibrary(db:any,userId:string,input:LibraryInput):Promise<Result>{
 const {kind,organizationId:org,resourceId,mode}=input;
 if(!UUID.test(userId))return {status:401,body:{error:'Login required.'}};
 const m=await db.from(kind+'_memberships').select('id').eq('organization_id',org).eq('profile_id',userId).eq('member_role','student').eq('status','active').limit(1).maybeSingle();
 if(m.error)return {status:503,body:{error:'Unable to verify membership.'}};
 if(!m.data)return {status:403,body:{error:'Active student membership required.'}};
 const e=await db.from(kind+'_enrollments').select('section_id').eq('organization_id',org).eq('student_id',userId).eq('status','active').limit(30);
 if(e.error)return {status:503,body:{error:'Unable to verify enrollment.'}};
 const enrolled=(e.data||[]).map((row:any)=>String(row.section_id)).filter((id:string)=>UUID.test(id));
 if(!enrolled.length)return {status:403,body:{error:'Active enrollment required.'}};
 let query:any, check:(row:any)=>boolean;
 if(kind==='school'){
  const result=await db.from('school_sections').select('id,class_id').eq('organization_id',org).eq('is_active',true).in('id',enrolled);
  if(result.error)return {status:503,body:{error:'Unable to verify class.'}};
  const sections:Section[]=(result.data||[]).filter((s:any)=>UUID.test(s.id)&&UUID.test(s.class_id)&&enrolled.includes(s.id));
  if(!sections.length)return {status:403,body:{error:'Active class required.'}};
  query=db.from('school_resources').select('id,organization_id,class_id,section_id,title,description,resource_type,subject_name,file_url,light_file_url,dark_file_url,visibility,status')
   .eq('organization_id',org).in('status',['active','published']).in('visibility',VIS)
   .or(sections.map(s=>`and(or(class_id.is.null,class_id.eq.${s.class_id}),or(section_id.is.null,section_id.eq.${s.id}))`).join(','));
  check=row=>schoolResourceAllowed(row,org,sections);
 }else{
  const p=await db.from('profiles').select('college_id,university_stream,university_degree,university_semester').eq('id',userId).maybeSingle();
  if(p.error)return {status:503,body:{error:'Unable to verify profile.'}};
  if(!p.data||p.data.college_id!==org)return {status:403,body:{error:'College profile does not match this institution.'}};
  query=db.from('college_resources').select('id,college_id,title,resource_type,stream,degree_name,semester,course_name,file_url,light_file_url,dark_file_url').eq('college_id',org);
  check=row=>collegeResourceAllowed(row,org,p.data);
 }
 if(resourceId){
  const result=await query.eq('id',resourceId).maybeSingle();
  if(result.error)return {status:503,body:{error:'Unable to load document.'}};
  if(!result.data||!check(result.data))return {status:404,body:{error:'Resource unavailable for this class.'}};
  const url=source(result.data,mode);
  return url?{status:200,body:{},sourceUrl:url}:{status:409,body:{error:'No approved PDF source is available for this resource.'}};
 }
 const result=await query.order('created_at',{ascending:false}).order('id').limit(100);
 if(result.error)return {status:503,body:{error:'Unable to load library.'}};
 const resources=(result.data||[]).filter(check).map((row:any)=>({id:row.id,title:row.title,description:row.description||null,
  subject:row.subject_name||row.course_name||null,resource_type:row.resource_type,readable:Boolean(source(row,mode))}));
 return {status:200,body:{resources}};
}
