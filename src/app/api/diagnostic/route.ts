import { NextRequest,NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { approvedGeneration,movedQuestionSource } from '@/lib/syllabus/compatibility';
export const runtime='nodejs';
async function authenticated(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 return Boolean(user);
}
const unauthorized=()=>NextResponse.json({status:'error',error:'Login required.'},{status:401});
export async function GET(){if(!await authenticated())return unauthorized();return movedQuestionSource('/diagnostic');}
export async function POST(req:NextRequest){if(!await authenticated())return unauthorized();return approvedGeneration(req,'/diagnostic');}
