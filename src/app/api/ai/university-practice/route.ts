import { movedQuestionSource } from '@/lib/syllabus/compatibility';
export const runtime='nodejs';
export async function POST(){return movedQuestionSource("/syllabus");}
