export const paperSections=['mcqs','shortQuestions','longQuestions','letterQuestions','vocabQuestions','grammarQuestions','numericalQuestions','extraQuestions'] as const;
export function paperQuestions(snapshot:any):any[]{
 return paperSections.flatMap(key=>Array.isArray(snapshot?.[key])?snapshot[key]:[]);
}
/** The assigned student's browser and readable quiz row must never contain the answer key. */
export function publicPaperQuestions(snapshot:any){
 return paperQuestions(snapshot).map(q=>({
  q:String(q.q??''),
  ...(Array.isArray(q.opts)?{opts:q.opts.map(String)}:{}),
  marks:Number(q.marks)||1,
 }));
}
export function scoreSharedMcqs(questions:any[],answers:Record<string,unknown>){
 const mcqs=questions.filter(q=>Array.isArray(q.opts)&&q.opts.length>=2);
 let mcqScore=0,mcqTotal=0,correctCount=0,incorrectCount=0,skippedCount=0;
 for(const [index,q] of mcqs.entries()){
  const marks=Number(q.marks)||1;mcqTotal+=marks;
  const answer=answers['mcq:'+index]??(typeof q.id==='string'?answers[q.id]:undefined)??answers[String(index)];
  const option=typeof answer==='number'?answer:typeof answer==='string'&&/^\d+$/.test(answer)?Number(answer):NaN;
  if(!Number.isInteger(option)||option<0||option>=q.opts.length){skippedCount++;continue;}
  if(option===Number(q.correct)){correctCount++;mcqScore+=marks;}else incorrectCount++;
 }
 return {mcqScore,mcqTotal,correctCount,incorrectCount,skippedCount,writtenPending:questions.length>mcqs.length};
}
