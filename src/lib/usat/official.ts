/** HEC ETC Undergraduate Studies Admission Test, official 2026 specification. */
export const USAT_VERSION='hec-usat-2026';
export const USAT_SOURCE='https://www.hec.gov.pk/english/services/students/etc/PublishingImages/Content%20Weightages%20for%20%28USAT%29.pdf';
export const USAT_DURATION_SECONDS=100*60;
export {ENTRY_MAX_CUSTOM_MINUTES} from '@/lib/entry-test/official';
export const USAT_SUBJECTS=['verbal-reasoning','quantitative-reasoning','physics','chemistry','mathematics','biology','computer-science','statistics','economics','accounting','commerce','islamiyat','ethics','pakistan-studies','general-knowledge'] as const;
export type USATSubject=typeof USAT_SUBJECTS[number];
export const SUBJECT_LABELS:Record<USATSubject,string>={'verbal-reasoning':'Verbal Reasoning','quantitative-reasoning':'Quantitative Reasoning',physics:'Physics',chemistry:'Chemistry',mathematics:'Mathematics',biology:'Biology','computer-science':'Computer Science',statistics:'Statistics',economics:'Economics',accounting:'Accounting',commerce:'Commerce',islamiyat:'Islamiyat',ethics:'Ethics','pakistan-studies':'Pakistan Studies','general-knowledge':'General Knowledge'};
export const DIFFICULTIES=['easy','moderate','difficult'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export type Requirement={subject:USATSubject;chapter:string|null;quota:number};
const req=(subject:USATSubject,quota:number,chapter:string|null=null):Requirement=>({subject,chapter,quota});
export const COMMON_REQUIREMENTS=[req('verbal-reasoning',5,'Analogy'),req('verbal-reasoning',4,'Synonym/Antonym'),req('verbal-reasoning',6,'Sentence Completion'),req('verbal-reasoning',5,'Comprehension'),req('quantitative-reasoning',6,'Arithmetic'),req('quantitative-reasoning',4,'Algebra and Functions'),req('quantitative-reasoning',3,'Geometry'),req('quantitative-reasoning',3,'Equations'),req('quantitative-reasoning',3,'Statistics'),req('quantitative-reasoning',6,'Scenario Based/Mental Mathematics')] as const;
const variant=(id:string,label:string,requirements:Requirement[])=>({id,label,defaultCount:75,mockCounts:[75],essayWeight:25,requirements:[...COMMON_REQUIREMENTS,...requirements]});
export const USAT_VARIANTS=[
 variant('usat-e','USAT-E · Pre-Engineering',[req('physics',10),req('chemistry',10),req('mathematics',10)]),
 variant('usat-m','USAT-M · Pre-Medical',[req('physics',8),req('chemistry',8),req('biology',14)]),
 variant('usat-cs','USAT-CS · Computer Science',[req('physics',8),req('computer-science',14),req('mathematics',8)]),
 variant('usat-gs','USAT-GS · General Science',[req('mathematics',10),req('statistics',10),req('economics',10)]),
 variant('usat-com','USAT-COM · Commerce',[req('accounting',10),req('commerce',10),req('economics',10)]),
 variant('usat-a-islamiyat','USAT-A · Arts/Humanities (Islamiyat)',[req('islamiyat',10),req('pakistan-studies',10),req('general-knowledge',10)]),
 variant('usat-a-ethics','USAT-A · Arts/Humanities (Ethics)',[req('ethics',10),req('pakistan-studies',10),req('general-knowledge',10)]),
] as const;
export type USATVariant=typeof USAT_VARIANTS[number]['id'];
export const getCombination=(id:unknown)=>USAT_VARIANTS.find(v=>v.id===id);
export function mockRequirements(id:unknown,count?:number):Requirement[]|null{
 const c=getCombination(id);if(!c||count!==undefined&&count!==75)return null;return [...c.requirements];
}
export function validChapter(subject:USATSubject,chapter:string){const exact=COMMON_REQUIREMENTS.filter(r=>r.subject===subject);return !exact.length||exact.some(r=>r.chapter===chapter);}
export const USAT_COMBINATIONS=USAT_VARIANTS;
export const USAT_BLUEPRINT={version:USAT_VERSION,examCode:'usat',durationSeconds:USAT_DURATION_SECONDS,questions:75,marksCorrect:1,marksIncorrect:0,marksBlank:0,source:USAT_SOURCE,combinations:USAT_VARIANTS,editorial:false,officialTiming:true,essaySeparate:true,essayMinutes:40,essayMarks:25} as const;
export const validCaseGroupId=(s:unknown):s is string => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(s);
export type EntryQuestion={id:string;subject:USATSubject;chapter:string;topicId:string;grade:11|12;stem:string;options:string[];correctIndex:number;explanation:string;source:string;difficulty:Difficulty;caseGroupId?:string};
export type EntryMode='mock'|'practice';
export type EntryAttempt={id:string;mode:EntryMode;combination:string|null;subject:USATSubject|null;topic:string|null;version:string;status:'in_progress'|'completed';revision:number;started_at:string;deadline_at:string|null;completed_at:string|null;questions:EntryQuestion[];answers:Record<string,number>;score:number|null;correct_count:number|null;incorrect_count:number|null;skipped_count:number|null};
export type EntryAttemptPublic=Omit<EntryAttempt,'questions'>&{questions:(Pick<EntryQuestion,'subject'|'chapter'|'grade'|'stem'|'options'>&{correctIndex?:number;explanation?:string;source?:string;difficulty?:Difficulty})[];maxMarks:number;serverNow:string;marksIncorrect:number};
export type EntryTopic={id:string;subject:USATSubject;label:string;grade:11|12;count:number;independentCount:number};
export type EntryCatalogue={topics:EntryTopic[];counts:Record<USATSubject,number>;independentCounts:Record<USATSubject,number>;requirements:Record<string,{subject:USATSubject;chapter:string|null;quota:number;count:number}[]>;mockReady:Record<string,boolean>};
