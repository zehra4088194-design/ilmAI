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
  const supportedCount=schema==='7'?10:schema==='6'?9:schema==='5'?8:schema==='4'?7:schema==='3'?6:schema==='2'?5:4;
  return NextResponse.json({exams:examDefinitions().slice(0,supportedCount)},{headers});
 }catch{return NextResponse.json({error:'Entry preparation unavailable.'},{status:503,headers});}
}
