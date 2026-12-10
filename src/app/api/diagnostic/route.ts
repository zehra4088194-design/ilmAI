import { NextRequest } from 'next/server';
import { approvedGeneration,movedQuestionSource } from '@/lib/syllabus/compatibility';
export const runtime='nodejs';
export async function GET(){return movedQuestionSource('/diagnostic');}
export async function POST(req:NextRequest){return approvedGeneration(req,'/diagnostic');}
