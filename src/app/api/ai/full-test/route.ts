import { NextRequest } from 'next/server';
import { approvedGeneration } from '@/lib/syllabus/compatibility';
export const runtime='nodejs';
export async function POST(req:NextRequest){return approvedGeneration(req,"/full-test");}
export interface FullTestPaper {
 title:string; totalMarks:number|null; timeAllowed:number;
 mcqs:{q:string;opts:string[];correct:number;exp:string}[];
 shortQs:{q:string;marks:number;keyPoints:string[]}[];
 longQs:{q:string;marks:number;keyPoints:string[];guide:string}[];
}
