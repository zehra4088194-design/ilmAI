import {authenticateMobile,inMobileContext,mobileJson} from '@/lib/supabase/mobile-context';
import {issueStudentCards,studentCardProfile,cardRoster} from '@/lib/student-cards/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const mobile=await authenticateMobile(req);if(!mobile||mobile.user.is_anonymous)return mobileJson({error:'Login required.'},401);
 return inMobileContext(mobile,()=>new URL(req.url).searchParams.has('token')?studentCardProfile(req):cardRoster(req));
}
export async function POST(req:Request){
 const mobile=await authenticateMobile(req);if(!mobile||mobile.user.is_anonymous)return mobileJson({error:'Login required.'},401);
 return inMobileContext(mobile,()=>issueStudentCards(req));
}
