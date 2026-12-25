import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { filterSavedSourceMcqs, filterSavedSourceWrittenQuestions } from './source-fallback';
import { bankNumericalRows, isStoredNumerical, withoutNumericalCopies } from '@/lib/tests/numerical-classification';
import { loadNumericalEvidence } from '@/lib/tests/numerical-evidence';
import { pickDistinctQuestionGroups,uniqueByQuestion } from '@/lib/tests/paper-selection';

/** A saved question pool, not an AI-generated replacement. Its caller checks
 * the resource's access level and feature limits before obtaining it. */
export async function savedResourceBank(kind:string, id:string) {
  const db=createServiceClient() as any;
  const {data,error}=await db.from('resource_mcq_sets')
    .select('questions,short_questions,long_questions,extended_questions,status')
    .eq('resource_kind',kind).eq('resource_id',id).eq('status','ready').maybeSingle();
  if(error)throw new Error('Saved questions could not be loaded.');
  if(!data)return null;
  const short=Array.isArray(data.short_questions)?data.short_questions:[];
  const long=Array.isArray(data.long_questions)?data.long_questions:[];
  const numerical=bankNumericalRows(data);
  const evidence=await loadNumericalEvidence(db,[],[...short,...long,...numerical],true);
  // Filter the source shape without rewriting any original question or answer.
  const numericRaw=[...numerical,...[...short,...long].filter((row:unknown)=>isStoredNumerical(row,evidence))];
  const numericalQs=uniqueByQuestion(filterSavedSourceWrittenQuestions(numericRaw,'long'));
  const longQs=withoutNumericalCopies(filterSavedSourceWrittenQuestions(long.filter((row:unknown)=>!isStoredNumerical(row,evidence)),'long'),numericalQs);
  return {
    mcqs:filterSavedSourceMcqs(data.questions),
    shortQs:withoutNumericalCopies(filterSavedSourceWrittenQuestions(short.filter((row:unknown)=>!isStoredNumerical(row,evidence)),'short'),numericalQs),
    longQs,numericalQs,
  };
}
export function selectSavedResourcePaper(bank:NonNullable<Awaited<ReturnType<typeof savedResourceBank>>>,counts:{mcq:number;short:number;long:number;numerical:number}){
 const {mcq,short,long,numerical}=pickDistinctQuestionGroups({mcq:bank.mcqs,short:bank.shortQs,long:bank.longQs,numerical:bank.numericalQs},counts,'MIXED');
 const shortages={mcq:counts.mcq-mcq.length,short:counts.short-short.length,long:counts.long-long.length,numerical:counts.numerical-numerical.length};
 return {mcqs:mcq,shortQs:short,longQs:[...long,...numerical.map(q=>({...q,chapterQuestionType:'numerical' as const}))],shortages};
}
