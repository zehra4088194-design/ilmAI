import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { filterSavedSourceMcqs, filterSavedSourceWrittenQuestions } from './source-fallback';

/** A saved question pool, not an AI-generated replacement. Its caller checks
 * the resource's access level and feature limits before obtaining it. */
export async function savedResourceBank(kind:string, id:string) {
  const {data,error}=await (createServiceClient() as any).from('resource_mcq_sets')
    .select('questions,short_questions,long_questions,status')
    .eq('resource_kind',kind).eq('resource_id',id).eq('status','ready').maybeSingle();
  if(error)throw new Error('Saved questions could not be loaded.');
  if(!data)return null;
  return {
    mcqs:filterSavedSourceMcqs(data.questions),
    shortQs:filterSavedSourceWrittenQuestions(data.short_questions,'short'),
    longQs:filterSavedSourceWrittenQuestions(data.long_questions,'long'),
  };
}
