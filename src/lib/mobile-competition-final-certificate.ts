import 'server-only';
import {z} from 'zod';
import type {NextRequest} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {generateCompetitionCertificatePdf} from '@/lib/competitions/certificate';
import {COMPETITION_TYPE_LABEL} from '@/lib/competitions/types';
const uuid=z.string().uuid(),date=z.string().datetime({offset:true});
const finalSchema=z.object({
  version:z.literal('verified-competition-final-v1'),
  competitionId:uuid,ownerId:uuid,studentName:z.string().trim().min(1).max(200),
  competitionTitle:z.string().trim().min(1).max(250),
  competitionType:z.enum(['daily','class_vs_class','school_vs_school']),
  startsAt:date,endsAt:date,completedAt:date,finalizedAt:date,
  rank:z.number().int().positive(),participants:z.number().int().positive(),
  percentile:z.number().finite().min(0).max(100),
  score:z.number().finite().nonnegative(),maxScore:z.number().finite().positive(),
  proof:z.literal('server_scored_and_frozen')
}).strict();
type FinalSnapshot=z.infer<typeof finalSchema>;
// Only use a sealed result supplied by a server-authoritative immutable contract;
// neither current competition_entries nor competition_certificates provides that.
export function validateFinalCertificate(snapshot:unknown,owner:string,competition:string,now=Date.now()):FinalSnapshot|null{
  const parsed=finalSchema.safeParse(snapshot);if(!parsed.success)return null;
  const s=parsed.data,starts=Date.parse(s.startsAt),ends=Date.parse(s.endsAt),completed=Date.parse(s.completedAt),finalized=Date.parse(s.finalizedAt);
  if(s.ownerId!==owner||s.competitionId!==competition||starts>=ends||completed<starts||completed>ends||
      finalized<ends||finalized>now||ends>=now||s.rank>s.participants||s.score>s.maxScore)return null;
  const expected=Math.round(((s.participants-s.rank)/s.participants)*1000)/10;
  if(Math.abs(expected-s.percentile)>1e-6)return null;
  return s;
}
// This is a proposed native route. The prerequisite RPC is deliberately NOT installed by
// this patch. Current production has no trusted finalization contract: fail closed.
export async function competitionFinalCertificate(competitionId:unknown){
  try{
    const id=uuid.safeParse(competitionId);
    if(!id.success)return mobileJson({error:'Invalid competition.'},400);
    const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
    if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
    const profile=await auth.from('profiles').select('role').eq('id',user.id).maybeSingle();
    if(profile.error||profile.data?.role!=='student')return mobileJson({error:'A completed student profile is required.'},403);
    // RPC accepts only competition ID; owner is auth.uid() inside reviewed DB function.
    // Result is from server-scored immutable snapshot and own row, never client JSON.
    const {data,error:readError}=await (auth as any).rpc('competition_certificate_finalized_for_me',{p_competition_id:id.data});
    if(readError){
      if(['PGRST202','42883'].includes(readError.code||''))return mobileJson({error:'Verified final certificates are not available yet.'},409);
      return mobileJson({error:'Verified final certificate unavailable.'},503);
    }
    const s=validateFinalCertificate(data,user.id,id.data);
    if(!s)return mobileJson({error:'Your competition result is not verified and finalized.'},409);
    const pdf=await generateCompetitionCertificatePdf({studentName:s.studentName,competitionTitle:s.competitionTitle,
      competitionTypeLabel:COMPETITION_TYPE_LABEL[s.competitionType],rank:s.rank,percentile:s.percentile,
      totalParticipants:s.participants,score:s.score,dateLabel:new Date(s.endsAt).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'})});
    return new Response(new Uint8Array(pdf),{headers:{'Content-Type':'application/pdf','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'attachment'}});
  }catch{return mobileJson({error:'Verified final certificate unavailable.'},503);}
}

export async function mobileCompetitionFinalCertificate(req:NextRequest){
  if(req.nextUrl.searchParams.size!==1)return mobileJson({error:'Invalid competition.'},400);
  return competitionFinalCertificate(req.nextUrl.searchParams.get('id'));
}
