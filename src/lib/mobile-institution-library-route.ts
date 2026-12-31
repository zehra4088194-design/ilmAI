import 'server-only';
import type {NextRequest} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {fetchProtectedFile} from '@/lib/resources/server';
import {institutionLibraryInput,institutionLibrary} from './mobile-institution-library';
export async function mobileInstitutionLibrary(req:NextRequest,document:boolean){
 const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
 if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
 let value:unknown;
 try{value=document?await req.json():Object.fromEntries(req.nextUrl.searchParams);}catch{return mobileJson({error:'Invalid resource request.'},400);}
 const input=institutionLibraryInput(value,document);
 if(!input)return mobileJson({error:'Invalid resource request.'},400);
 const result=await institutionLibrary(auth,user.id,input);
 if(result.status!==200||!document)return mobileJson(result.body,result.status);
 if(!result.sourceUrl)return mobileJson({error:'Document unavailable.'},404);
 try{
  const remote=await fetchProtectedFile({sourceUrl:result.sourceUrl,fileType:'pdf'});
  if(!remote.body)return mobileJson({error:'Document unavailable.'},503);
  return new Response(remote.body,{headers:{'Content-Type':'application/pdf','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }catch{return mobileJson({error:'Approved document could not be opened.'},502);}
}
