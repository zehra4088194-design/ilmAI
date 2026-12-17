/** Labels are suggestions, not a fixed taxonomy. All subjects share the existing recursive tree. */
export function suggestedNodeKinds(subject: string): string[] {
 const name=subject.toLowerCase();
 if(name.includes('mathematics'))return ['Chapter','Exercise','Review exercise','Example','Question group','Part','Subpart','Topic','Section'];
 if(name==='english')return ['Unit','Lesson','Poem','Section','Grammar','Vocabulary','Comprehension','Translation','Writing','Exercise','Question group','Part'];
 if(name==='urdu')return ['سبق','نظم','غزل','نثر','قواعد','تشریح','خلاصہ','تفہیم','انشا','ترجمہ','مشق','سوال','جزو'];
 if(name==='islamiat')return ['باب','سبق','موضوع','ذیلی موضوع','آیت','حدیث','سیرت','مشق','سوال','جزو'];
 if(name.includes('tarjuma')||name.includes('quran'))return ['سورۃ','آیات','آیت','الفاظ و معانی','ترجمہ','تشریح','تفہیم','مشق','سوال','جزو'];
 return ['Chapter','Topic','Subtopic','Section','Exercise','Question group','Part'];
}
/** Snapshot common prompts into each assessable item so a randomly selected part is self-contained. */
export function composeQuestionPrompt(instructions: (string|null|undefined)[], stem: string): string {
 const parts=[...instructions,stem].map(s=>(s??'').trim()).filter(Boolean);
 return parts.filter((s,i)=>parts.indexOf(s)===i).join('\n\n');
}
