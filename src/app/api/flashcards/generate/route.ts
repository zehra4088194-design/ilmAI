import { NextRequest } from 'next/server';
import { approvedGeneration } from '@/lib/syllabus/compatibility';
export const runtime='nodejs';
export async function POST(req:NextRequest){return approvedGeneration(req,"/flashcards");}
