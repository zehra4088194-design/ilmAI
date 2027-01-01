import {authenticateMobile,inMobileContext,mobileJson} from '@/lib/supabase/mobile-context';
import {readInstitutionManagement,writeInstitutionManagement} from '@/lib/mobile/institution-management';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=120;
export async function GET(req:Request){const mobile=await authenticateMobile(req);if(!mobile||mobile.user.is_anonymous)return mobileJson({error:'Login required.'},401);return inMobileContext(mobile,()=>readInstitutionManagement(req));}
export async function POST(req:Request){const mobile=await authenticateMobile(req);if(!mobile||mobile.user.is_anonymous)return mobileJson({error:'Login required.'},401);return inMobileContext(mobile,()=>writeInstitutionManagement(req));}
