import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {entryPortalAccess} from '@/lib/entry-test/access.server';
import {legacyQuestionAccessAllowed} from '@/lib/syllabus/legacy-access';
import {ECAT_SUBJECTS,type EntrySubject} from '@/lib/entry-test/official';
import {MDCAT_SUBJECTS,type MDCATSubject,type Difficulty} from '@/lib/mdcat/official';
import {normalizeBankQuestion as normalizeECAT,completePassageGroups,deduplicateBank as dedupECAT} from '@/lib/entry-test/selection';
import {normalizeBankQuestion as normalizeMDCAT,deduplicateBank as dedupMDCAT} from '@/lib/mdcat/selection';
import {entryCatalogue as mdcatCatalogue} from '@/lib/mdcat/bank.server';
import {NAT_SUBJECTS,type NATSubject,type Difficulty as NATDifficulty} from '@/lib/nat/official';
import {normalizeBankQuestion as normalizeNAT,completePassageGroups as completeNATPassages,deduplicateBank as dedupNAT} from '@/lib/nat/selection';
import {entryCatalogue as natCatalogue} from '@/lib/nat/bank.server';
import {NET_SUBJECTS,type NETSubject,type Difficulty as NETDifficulty} from '@/lib/net/official';
import {normalizeBankQuestion as normalizeNET,deduplicateBank as dedupNET} from '@/lib/net/selection';
import {entryCatalogue as netCatalogue} from '@/lib/net/bank.server';
import {FAST_SUBJECTS,type FASTSubject,type Difficulty as FASTDifficulty} from '@/lib/fast/official';
import {normalizeBankQuestion as normalizeFAST,deduplicateBank as dedupFAST} from '@/lib/fast/selection';
import {entryCatalogue as fastCatalogue} from '@/lib/fast/bank.server';
import {USAT_SUBJECTS,type USATSubject,type Difficulty as USATDifficulty} from '@/lib/usat/official';
import {normalizeBankQuestion as normalizeUSAT,deduplicateBank as dedupUSAT} from '@/lib/usat/selection';
import {entryCatalogue as usatCatalogue} from '@/lib/usat/bank.server';
import {LAT_SUBJECTS,type LATSubject,type Difficulty as LATDifficulty} from '@/lib/lat/official';
import {normalizeBankQuestion as normalizeLAT,deduplicateBank as dedupLAT} from '@/lib/lat/selection';
import {entryCatalogue as latCatalogue} from '@/lib/lat/bank.server';
import {GIKI_SUBJECTS,type GIKISubject,type Difficulty as GIKIDifficulty} from '@/lib/giki/official';
import {normalizeBankQuestion as normalizeGIKI,deduplicateBank as dedupGIKI} from '@/lib/giki/selection';
import {entryCatalogue as gikiCatalogue} from '@/lib/giki/bank.server';
import {PIEAS_SUBJECTS,type PIEASSubject,type Difficulty as PIEASDifficulty} from '@/lib/pieas/official';
import {normalizeBankQuestion as normalizePIEAS,deduplicateBank as dedupPIEAS} from '@/lib/pieas/selection';
import {entryCatalogue as pieasCatalogue} from '@/lib/pieas/bank.server';
import {IBA_SUBJECTS,type IBASubject,type Difficulty as IBADifficulty} from '@/lib/iba/official';
import {normalizeBankQuestion as normalizeIBA,deduplicateBank as dedupIBA} from '@/lib/iba/selection';
import {entryCatalogue as ibaCatalogue} from '@/lib/iba/bank.server';
import {ENTRY_EXAMS} from '@/lib/entry-test/exam-registry';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store'};
const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers});
const unavailable=()=>json({error:'Study material is temporarily unavailable. Please retry.'},503);
const pageSize=20;
const schema=z.object({exam:z.enum(ENTRY_EXAMS),action:z.enum(['catalogue','part']),subject:z.string().max(40).optional(),topic:z.string().min(1).max(160).optional(),part:z.coerce.number().int().min(1).max(5000).optional(),kind:z.enum(['chapter','passage']).optional()}).strict();
const fields='id,subject,chapter,topic_id,grade,stem,options,correct_index,explanation,source';
type Row={id:string;subject:string;chapter:string;topic_id:string;grade:11|12;stem:unknown;options:unknown;correct_index:unknown;explanation:unknown;source:string;difficulty?:Difficulty;passage_id?:string;passage_text?:string;passage_source?:string;passage_position?:number;case_group_id?:string};
const publicQuestion=(q:{id:string;stem:string;options:string[];correctIndex:number;explanation:string;chapter:string;grade:number})=>({id:q.id,stem:q.stem,options:q.options,correctIndex:q.correctIndex,explanation:q.explanation,chapter:q.chapter,grade:q.grade});
export async function GET(req:NextRequest){
 try{
  const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
  if(error||!user)return json({error:'Login required.'},401);
  const access=await entryPortalAccess(user.id);
  if(access==='denied')return json({error:'Study material is available to completed student profiles only.'},403);
  if(access!=='eligible')return unavailable();
  const parsed=schema.safeParse(Object.fromEntries(req.nextUrl.searchParams));if(!parsed.success)return json({error:'Invalid study selection.'},400);
  const p=parsed.data,db=createServiceClient();
  if(p.action==='catalogue'){
   if(p.subject||p.topic||p.part||p.kind)return json({error:'Invalid study selection.'},400);
   if(p.exam==='nat'){
    const catalogue=await natCatalogue(user.id);
    return json({topics:catalogue.topics.filter(t=>!(t.subject==='english'&&t.label==='Comprehension')),englishPassageGroups:catalogue.passageGroups});
   }
   if(p.exam==='fast'){
    const catalogue=await fastCatalogue(user.id);
    return json({topics:catalogue.topics,englishPassageGroups:0});
   }
   if(p.exam==='usat'){
    const catalogue=await usatCatalogue(user.id);
    return json({topics:catalogue.topics,englishPassageGroups:0});
   }
   if(p.exam==='giki'){const catalogue=await gikiCatalogue(user.id);return json({topics:catalogue.topics,englishPassageGroups:0});}
   if(p.exam==='pieas'){const catalogue=await pieasCatalogue(user.id);return json({topics:catalogue.topics,englishPassageGroups:0});}
   if(p.exam==='iba'){const catalogue=await ibaCatalogue(user.id);return json({topics:catalogue.topics,englishPassageGroups:0});}
   if(p.exam==='lat'){
    const catalogue=await latCatalogue(user.id);
    return json({topics:catalogue.topics,englishPassageGroups:0});
   }
   if(p.exam==='net'){
    const catalogue=await netCatalogue(user.id);
    return json({topics:catalogue.topics,englishPassageGroups:0});
   }
   if(p.exam==='mdcat'){
    const catalogue=await mdcatCatalogue(user.id);
    return json({topics:catalogue.topics,englishPassageGroups:0});
   }
   const allow=await legacyQuestionAccessAllowed();
   const result=await db.rpc('entry_test_study_catalogue',{p_owner:user.id,p_allow_textbook:allow});
   if(result.error||!result.data)return unavailable();
   return json(result.data);
  }
  const subjects:readonly string[]=p.exam==='ecat'?ECAT_SUBJECTS:p.exam==='nat'?NAT_SUBJECTS:p.exam==='net'?NET_SUBJECTS:p.exam==='fast'?FAST_SUBJECTS:p.exam==='usat'?USAT_SUBJECTS:p.exam==='lat'?LAT_SUBJECTS:p.exam==='giki'?GIKI_SUBJECTS:p.exam==='pieas'?PIEAS_SUBJECTS:p.exam==='iba'?IBA_SUBJECTS:MDCAT_SUBJECTS;
  if(!p.subject||!subjects.includes(p.subject)||!p.part||!p.kind)return json({error:'Invalid study selection.'},400);
  const passage=p.kind==='passage';
  if(passage&&((p.exam==='mdcat'||p.exam==='net'||p.exam==='fast'||p.exam==='usat'||p.exam==='lat'||p.exam==='giki'||p.exam==='pieas'||p.exam==='iba')||p.subject!=='english'||p.topic)||!passage&&!p.topic)return json({error:'Invalid study selection.'},400);
  const size=passage?(p.exam==='nat'?5:10):pageSize,offset=(p.part-1)*size;
  const table=p.exam==='nat'?(passage?'nat_passage_bank_rows':'nat_standalone_bank_rows'):passage?'entry_test_passage_bank_rows':p.exam==='ecat'?'entry_test_standalone_bank_rows':p.exam==='net'?'net_bank_rows':p.exam==='fast'?'fast_bank_rows':p.exam==='usat'?'usat_bank_rows':p.exam==='lat'?'lat_bank_rows':p.exam==='giki'?'giki_bank_rows':p.exam==='pieas'?'pieas_bank_rows':p.exam==='iba'?'iba_bank_rows':'mdcat_bank_rows';
  let query=db.from(table).select(fields+(p.exam==='nat'?',difficulty'+(passage?',passage_id,passage_text,passage_position':''):passage?',passage_id,passage_text,passage_source,passage_position':(p.exam==='net'||p.exam==='fast'||p.exam==='usat'||p.exam==='lat'||p.exam==='giki'||p.exam==='pieas'||p.exam==='iba')?',difficulty,case_group_id':p.exam==='mdcat'?',difficulty':''),{count:'exact'}).eq('subject',p.subject);
  if(!passage){
   query=query.eq('topic_id',p.topic!);
   if(p.exam==='ecat'&&!await legacyQuestionAccessAllowed()) query=query.eq('origin','original');
  }
  query=passage?query.order('passage_id').order('passage_position'):query.order('id');
  const {data,error:readError,count}=await query.range(offset,offset+size-1);
  if(readError||!Array.isArray(data)||typeof count!=='number'||data.length>size)return unavailable();
  const rows=data as unknown as Row[];
  const parts=Math.ceil(count/size);
  if(p.part>Math.max(1,parts))return json({error:'That part is no longer available. Choose another part.'},404);
  if(passage){
   if(!rows.length)return json({questions:[],part:p.part,parts,total:count,passage:null});
   if(count%size!==0||rows.length!==size)return unavailable();
   if(p.exam==='nat'){
    const normalized=rows.map(r=>normalizeNAT({...r,subject:'english',topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as NATDifficulty,passageId:r.passage_id||'',passageText:r.passage_text||'',passagePosition:r.passage_position||0}));
    if(normalized.some(q=>!q))return unavailable();
    const groups=completeNATPassages(normalized as NonNullable<typeof normalized[number]>[]);
    if(groups.length!==1)return unavailable();
    return json({part:p.part,parts,total:count,passage:groups[0]![0]!.passageText,questions:groups[0]!.map(publicQuestion)});
   }
   const normalized=rows.map(r=>normalizeECAT({...r,subject:'english',topicId:r.topic_id,correctAnswer:r.correct_index,passage:{id:r.passage_id||'',text:r.passage_text||'',source:r.passage_source||'',position:r.passage_position||0}}));
   if(normalized.some(q=>!q))return unavailable();
   const groups=completePassageGroups(normalized as NonNullable<typeof normalized[number]>[]);
   if(groups.length!==1)return unavailable();
   return json({part:p.part,parts,total:count,passage:groups[0]![0]!.passageText,questions:groups[0]!.map(publicQuestion)});
  }
  if(p.exam==='fast'){
   const normalized=rows.map(r=>normalizeFAST({...r,subject:r.subject as FASTSubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as FASTDifficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})}));
   if(normalized.some(q=>!q))return unavailable();
   const unique=dedupFAST(normalized as NonNullable<typeof normalized[number]>[]);
   if(unique.length!==rows.length)return unavailable();
   return json({part:p.part,parts,total:count,passage:null,questions:unique.map(publicQuestion)});
  }
  if(p.exam==='usat'){
   const normalized=rows.map(r=>normalizeUSAT({...r,subject:r.subject as USATSubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as USATDifficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})}));
   if(normalized.some(q=>!q))return unavailable();
   const unique=dedupUSAT(normalized as NonNullable<typeof normalized[number]>[]);
   if(unique.length!==rows.length)return unavailable();
   return json({part:p.part,parts,total:count,passage:null,questions:unique.map(publicQuestion)});
  }
  if(p.exam==='giki'){
   const normalized=rows.map(r=>normalizeGIKI({...r,subject:r.subject as GIKISubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as GIKIDifficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})}));
   if(normalized.some(q=>!q))return unavailable();
   const unique=dedupGIKI(normalized as NonNullable<typeof normalized[number]>[]);
   if(unique.length!==rows.length)return unavailable();
   return json({part:p.part,parts,total:count,passage:null,questions:unique.map(publicQuestion)});
  }
  if(p.exam==='pieas'){
   const normalized=rows.map(r=>normalizePIEAS({...r,subject:r.subject as PIEASSubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as PIEASDifficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})}));
   if(normalized.some(q=>!q))return unavailable();
   const unique=dedupPIEAS(normalized as NonNullable<typeof normalized[number]>[]);
   if(unique.length!==rows.length)return unavailable();
   return json({part:p.part,parts,total:count,passage:null,questions:unique.map(publicQuestion)});
  }
  if(p.exam==='iba'){
   const normalized=rows.map(r=>normalizeIBA({...r,subject:r.subject as IBASubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as IBADifficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})}));
   if(normalized.some(q=>!q))return unavailable();
   const unique=dedupIBA(normalized as NonNullable<typeof normalized[number]>[]);
   if(unique.length!==rows.length)return unavailable();
   return json({part:p.part,parts,total:count,passage:null,questions:unique.map(publicQuestion)});
  }
  if(p.exam==='lat'){
   const normalized=rows.map(r=>normalizeLAT({...r,subject:r.subject as LATSubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as LATDifficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})}));
   if(normalized.some(q=>!q))return unavailable();
   const unique=dedupLAT(normalized as NonNullable<typeof normalized[number]>[]);
   if(unique.length!==rows.length)return unavailable();
   return json({part:p.part,parts,total:count,passage:null,questions:unique.map(publicQuestion)});
  }
  if(p.exam==='net'){
   const normalized=rows.map(r=>normalizeNET({...r,subject:r.subject as NETSubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as NETDifficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})}));
   if(normalized.some(q=>!q))return unavailable();
   const unique=dedupNET(normalized as NonNullable<typeof normalized[number]>[]);
   if(unique.length!==rows.length)return unavailable();
   return json({part:p.part,parts,total:count,passage:null,questions:unique.map(publicQuestion)});
  }
  const questions=p.exam==='nat'?dedupNAT(rows.flatMap(r=>{const q=normalizeNAT({...r,subject:r.subject as NATSubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty as NATDifficulty});return q?[q]:[];})).map(publicQuestion):p.exam==='ecat'?dedupECAT(rows.flatMap(r=>{const q=normalizeECAT({...r,subject:r.subject as EntrySubject,topicId:r.topic_id,correctAnswer:r.correct_index});return q?[q]:[];})).map(publicQuestion):dedupMDCAT(rows.flatMap(r=>{const q=normalizeMDCAT({...r,subject:r.subject as MDCATSubject,topicId:r.topic_id,correctAnswer:r.correct_index,difficulty:r.difficulty!});return q?[q]:[];})).map(publicQuestion);
  return json({part:p.part,parts,total:count,passage:null,questions});
 }catch{return unavailable();}
}
