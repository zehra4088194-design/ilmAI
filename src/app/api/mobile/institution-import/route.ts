import {authenticateMobile,inMobileContext,mobileJson} from '@/lib/supabase/mobile-context';
import {mobileInstitutionImport} from '@/lib/mobile/institution-import';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=120;
export async function POST(req:Request){const m=await authenticateMobile(req);if(!m||m.user.is_anonymous)return mobileJson({error:'Login required.'},401);return inMobileContext(m,()=>mobileInstitutionImport(req));}
