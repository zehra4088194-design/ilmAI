import { NextRequest,NextResponse } from 'next/server';
import { POST as generateApprovedAttempt } from '@/app/api/syllabus/route';
import { syllabusRequiredMessage } from './policy';
export function movedQuestionSource(path='/syllabus'){
 return NextResponse.json({status:'error',error:syllabusRequiredMessage,redirectTo:path},{status:409});
}
export async function approvedGeneration(req:NextRequest,path='/syllabus'){
 let body:unknown;
 try{body=await req.clone().json();}catch{return NextResponse.json({status:'error',error:'Invalid question request'},{status:400});}
 if(!body||typeof body!=='object'||!('bookId' in body)||!('counts' in body))return movedQuestionSource(path);
 // No action is forwarded: compatibility endpoints may start a new attempt only.
 if('action' in body)return movedQuestionSource(path);
 return generateApprovedAttempt(req);
}
