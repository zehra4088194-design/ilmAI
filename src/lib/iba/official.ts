/** Official IBA Fall 2027 common UG subject scope; editorial simulation only. */
export const IBA_VERSION='iba-2027-practice';
export const IBA_SOURCE='https://admissions.iba.edu.pk/aptitude-test-syllabus/syllabus-aptitude-test-undergraduate-programs-rev1.pdf#page=1';
export const IBA_DURATION_SECONDS=0;
export {ENTRY_MAX_CUSTOM_MINUTES} from '@/lib/entry-test/official';
export const IBA_SUBJECTS=['mathematics','english'] as const;
export type IBASubject=typeof IBA_SUBJECTS[number];
export type IBAGrade=11|12;
export const SUBJECT_LABELS:Record<IBASubject,string>={mathematics:'Mathematics',english:'English'};
export const IBA_CHAPTERS:Record<IBASubject,readonly string[]>={mathematics:['Algebra','Advance Math','Geometry and Trigonometry','Problem Solving & Data Analysis'],english:['Reading Comprehension','Fill in the Blanks','Synonyms','Antonyms']};
export function validGrade(subject:IBASubject,grade:number):grade is IBAGrade{return IBA_SUBJECTS.includes(subject)&&[11,12].includes(grade);}
export function validChapter(subject:IBASubject,chapter:string){return IBA_CHAPTERS[subject]?.includes(chapter)??false;}
export const DIFFICULTIES=['easy','moderate','difficult'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export type Requirement={subject:IBASubject;chapter:string|null;quota:number};
const req=(subject:IBASubject,chapter:string,quota:number):Requirement=>({subject,chapter,quota});
export const IBA_VARIANTS=[{id:'iba-undergraduate',label:'IBA · All Undergraduate Programs practice',defaultCount:100,mockCounts:[100],defaultDurationMinutes:null,requirements:[req('mathematics','Algebra',21),req('mathematics','Advance Math',21),req('mathematics','Geometry and Trigonometry',9),req('mathematics','Problem Solving & Data Analysis',9),req('english','Reading Comprehension',10),req('english','Fill in the Blanks',10),req('english','Synonyms',10),req('english','Antonyms',10)]}] as const;
export type IBAVariant=typeof IBA_VARIANTS[number]['id'];
export const getCombination=(id:unknown)=>IBA_VARIANTS.find(v=>v.id===id);
export function mockRequirements(id:unknown,count?:number):Requirement[]|null{
 const c=getCombination(id);if(!c||(count!==undefined&&count!==c.defaultCount))return null;return [...c.requirements];
}
export const IBA_COMBINATIONS=IBA_VARIANTS;
export const IBA_BLUEPRINT={version:IBA_VERSION,examCode:'iba',durationSeconds:IBA_DURATION_SECONDS,questions:100,marksCorrect:1,marksIncorrect:0,marksBlank:0,source:IBA_SOURCE,combinations:IBA_VARIANTS,editorial:true,officialTiming:false,essaySeparate:false} as const;
export const validCaseGroupId=(s:unknown):s is string => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(s);
export type EntryQuestion={id:string;subject:IBASubject;chapter:string;topicId:string;grade:IBAGrade;stem:string;options:string[];correctIndex:number;explanation:string;source:string;difficulty:Difficulty;caseGroupId?:string};
export type EntryMode='mock'|'practice';
export type EntryAttempt={id:string;mode:EntryMode;combination:string|null;subject:IBASubject|null;topic:string|null;version:string;status:'in_progress'|'completed';revision:number;started_at:string;deadline_at:string|null;completed_at:string|null;questions:EntryQuestion[];answers:Record<string,number>;score:number|null;correct_count:number|null;incorrect_count:number|null;skipped_count:number|null};
export type EntryAttemptPublic=Omit<EntryAttempt,'questions'>&{questions:(Pick<EntryQuestion,'subject'|'chapter'|'grade'|'stem'|'options'>&{correctIndex?:number;explanation?:string;source?:string;difficulty?:Difficulty})[];maxMarks:number;serverNow:string;marksIncorrect:number};
export type EntryTopic={id:string;subject:IBASubject;label:string;grade:IBAGrade;count:number;independentCount:number};
export type EntryCatalogue={topics:EntryTopic[];counts:Record<IBASubject,number>;independentCounts:Record<IBASubject,number>;requirements:Record<string,{subject:IBASubject;chapter:string|null;quota:number;count:number}[]>;mockReady:Record<string,boolean>};
