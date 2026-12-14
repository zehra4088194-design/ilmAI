import { movedQuestionSource } from '@/lib/syllabus/compatibility';
export const runtime='nodejs';
export async function GET(){return movedQuestionSource();}
