/** HEC ETC Law Admission Test, official 2026 specification. */
export const LAT_VERSION='hec-lat-2026';
export const LAT_SOURCE='https://www.hec.gov.pk/english/HECAnnouncements/Documents/Content%20Weightages%20for%20HEC%20Law%20Admission%20Test%20LAT.pdf';
export const LAT_DURATION_SECONDS=100*60;
export {ENTRY_MAX_CUSTOM_MINUTES} from '@/lib/entry-test/official';
export const LAT_SUBJECTS=["english", "general-knowledge", "pakistan-studies", "islamiyat", "mathematics", "urdu"] as const;
export type LATSubject=typeof LAT_SUBJECTS[number];
export const SUBJECT_LABELS:Record<LATSubject,string>={"english": "English", "general-knowledge": "General Knowledge", "pakistan-studies": "Pakistan Studies", "islamiyat": "Islamic Studies", "mathematics": "Basic Mathematics", "urdu": "Urdu Vocabulary"};
export const DIFFICULTIES=['easy','moderate','difficult'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export type Requirement={subject:LATSubject;chapter:string|null;quota:number};
const req=(subject:LATSubject,quota:number,chapter:string|null=null):Requirement=>({subject,chapter,quota});
export const COMMON_REQUIREMENTS=[req('english',20),req('general-knowledge',20),req('pakistan-studies',10),req('islamiyat',10),req('mathematics',5),req('urdu',10)] as const;
export const LAT_VARIANTS=[{id:'lat-standard',label:'HEC LAT · Standard pattern',defaultCount:75,mockCounts:[75],essayWeight:25,requirements:[...COMMON_REQUIREMENTS]}] as const;
export type LATVariant=typeof LAT_VARIANTS[number]['id'];
export const getCombination=(id:unknown)=>LAT_VARIANTS.find(v=>v.id===id);
export function mockRequirements(id:unknown,count?:number):Requirement[]|null{
 const c=getCombination(id);if(!c||count!==undefined&&count!==75)return null;return [...c.requirements];
}
export function validChapter(subject:LATSubject,chapter:string){return subject!=='english'||['Synonyms','Antonyms','Prepositions'].includes(chapter);}
export const LAT_COMBINATIONS=LAT_VARIANTS;
export const LAT_BLUEPRINT={version:LAT_VERSION,examCode:'lat',durationSeconds:LAT_DURATION_SECONDS,questions:75,marksCorrect:1,marksIncorrect:0,marksBlank:0,source:LAT_SOURCE,combinations:LAT_VARIANTS,editorial:false,officialTiming:true,essaySeparate:true,essayMinutes:40,essayMarks:25,essayMaxWords:200} as const;
export const validCaseGroupId=(s:unknown):s is string => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(s);
export type EntryQuestion={id:string;subject:LATSubject;chapter:string;topicId:string;grade:11|12;stem:string;options:string[];correctIndex:number;explanation:string;source:string;difficulty:Difficulty;caseGroupId?:string};
export type EntryMode='mock'|'practice';
export type EntryAttempt={id:string;mode:EntryMode;combination:string|null;subject:LATSubject|null;topic:string|null;version:string;status:'in_progress'|'completed';revision:number;started_at:string;deadline_at:string|null;completed_at:string|null;questions:EntryQuestion[];answers:Record<string,number>;score:number|null;correct_count:number|null;incorrect_count:number|null;skipped_count:number|null};
export type EntryAttemptPublic=Omit<EntryAttempt,'questions'>&{questions:(Pick<EntryQuestion,'subject'|'chapter'|'grade'|'stem'|'options'>&{correctIndex?:number;explanation?:string;source?:string;difficulty?:Difficulty})[];maxMarks:number;serverNow:string;marksIncorrect:number};
export type EntryTopic={id:string;subject:LATSubject;label:string;grade:11|12;count:number;independentCount:number};
export type EntryCatalogue={topics:EntryTopic[];counts:Record<LATSubject,number>;independentCounts:Record<LATSubject,number>;requirements:Record<string,{subject:LATSubject;chapter:string|null;quota:number;count:number}[]>;mockReady:Record<string,boolean>};
