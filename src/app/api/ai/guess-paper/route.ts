import { NextRequest } from 'next/server';
import { approvedGeneration } from '@/lib/syllabus/compatibility';
export const runtime='nodejs';
export async function POST(req:NextRequest){return approvedGeneration(req,"/guess-paper");}
export interface GuessPaperResult {
 hotTopics:string[];mcqs:{q:string;opts:string[];likelihood:'high'|'medium'}[];
 shortQuestions:{q:string;marks:number;likelihood:'high'|'medium'}[];
 longQuestions:{q:string;marks:number;likelihood:'high'|'medium'}[];
 examTips:string[];disclaimer:string;
}
