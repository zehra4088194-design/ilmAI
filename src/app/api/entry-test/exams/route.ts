import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {entryPortalAccess} from '@/lib/entry-test/access.server';
import {examDefinitions} from '@/lib/entry-test/exam-registry';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(req?:NextRequest){
 const headers={'Cache-Control':'private, no-store'};
 try{
  const db=await createClient(),{data:{user},error}=await db.auth.getUser();
  if(error||!user)return NextResponse.json({error:'Login required.'},{status:401,headers});
  const access=await entryPortalAccess(user.id);
  if(access!=='eligible')return NextResponse.json({error:'Entry preparation unavailable.'},{status:access==='denied'?403:503,headers});
  const schema=req?.nextUrl.searchParams.get('schema');
  return NextResponse.json({exams:examDefinitions().filter(e=>schema==='6'||(e.examCode!=='pieas'&&(schema==='5'||(e.examCode!=='giki'&&(schema==='4'||(e.examCode!=='lat'&&(schema==='3'||(schema==='2'?e.examCode!=='usat':e.examCode!=='fast'&&e.examCode!=='usat'))))))))},{headers});
 }catch{return NextResponse.json({error:'Entry preparation unavailable.'},{status:503,headers});}
}
