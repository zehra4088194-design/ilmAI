import { NextRequest,NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isTeacherAuthorized } from '@/lib/teacher/authorization';
import { isPlacementEnabled } from '@/lib/ads/queries';
import { getStoreProductBanners } from '@/lib/ads/storeProductsFeed';
import { AD_COUNT,startAdTicket,advanceAdTicket,readAdTicket } from '@/lib/teacher/ad-gate';

export const runtime='nodejs';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(req:NextRequest){
 try{
  const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
  if(!user)return json({error:'Login required.'},401);
  if(!await isTeacherAuthorized(supabase,user.id))return json({error:'Teacher access required.'},403);
  const {data:profile,error}=await supabase.from('profiles').select('role,subscription_tier').eq('id',user.id).maybeSingle();
  if(error||!profile)return json({error:'Account unavailable.'},503);
  if(profile.subscription_tier!=='FREE')return json({error:'This plan does not require an ad gate.'},409);
  if(!await isPlacementEnabled('teacher_test_gate')||!await isPlacementEnabled('store_products'))return json({error:'Free paper promotions are temporarily unavailable.'},503);
  const body=await req.json();
  if(body.action==='start'){
   const available=await getStoreProductBanners(profile.role,null,20);
   const unique=[...new Map(available.map(b=>[b.id,b])).values()].slice(0,AD_COUNT);
   if(unique.length!==AD_COUNT)return json({error:'Two distinct store promotions are not available. Please retry.'},503);
   return json({banners:unique,token:startAdTicket(user.id,unique.map(b=>b.id))});
  }
  if(body.action==='advance'){
   const token=advanceAdTicket(body.token,user.id,body.adId);
   if(!token)return json({error:'Promotion timer is incomplete or expired. Restart the sequence.'},409);
   return json({token,complete:readAdTicket(token,user.id)?.step===AD_COUNT});
  }
  return json({error:'Unknown action.'},400);
 }catch{return json({error:'Could not load the promotion gate. Please retry.'},503);}
}
