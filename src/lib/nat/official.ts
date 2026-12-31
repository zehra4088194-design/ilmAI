/** NTS Category One (12 years of education): six published NAT-I variants. */
export const NAT_VERSION='nts-nat-i';
export const NAT_SOURCE='https://www.nts.org.pk/Products/NTSNAT/nat-paper-pattern.php';
export const NAT_DURATION_SECONDS=120*60;
export {ENTRY_MAX_CUSTOM_MINUTES} from '@/lib/entry-test/official';
export const NAT_SUBJECTS=['english','analytical','quantitative','physics','chemistry','mathematics','biology','computer-science','islamiyat','ethics','pakistan-studies','general-knowledge','statistics','economics','accounting','commerce'] as const;
export type NATSubject=typeof NAT_SUBJECTS[number];
export const SUBJECT_LABELS:Record<NATSubject,string>={english:'English',analytical:'Analytical',quantitative:'Quantitative',physics:'Physics',chemistry:'Chemistry',mathematics:'Mathematics',biology:'Biology','computer-science':'Computer Science',islamiyat:'Islamiyat',ethics:'Ethics','pakistan-studies':'Pakistan Studies','general-knowledge':'General Knowledge',statistics:'Statistics',economics:'Economics',accounting:'Accounting',commerce:'Commerce'};
export const DIFFICULTIES=['easy','moderate','difficult'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export type Requirement={subject:NATSubject;chapter:string|null;quota:number};
const req=(subject:NATSubject,quota:number,chapter:string|null=null):Requirement=>({subject,chapter,quota});
export const COMMON_REQUIREMENTS=[
 req('english',5,'Sentence Completion'),req('english',3,'Analogy'),req('english',4,'Antonym'),req('english',5,'Comprehension'),req('english',3,'Synonym'),
 req('analytical',12,'Scenario Based'),req('analytical',8,'Statements Based'),
 req('quantitative',13,'Arithmetic'),req('quantitative',4,'Algebra'),req('quantitative',3,'Geometry')
] as const;
export const CS_REQUIREMENTS=[req('computer-science',4,'Introduction to Computer'),req('computer-science',3,'Programming Skills'),req('computer-science',3,'Fundamentals of Database')] as const;
export const NAT_VARIANTS=[
 {id:'nat-ie',label:'NAT-IE · Pre-Engineering',requirements:[req('physics',10),req('chemistry',10),req('mathematics',10)]},
 {id:'nat-im',label:'NAT-IM · Pre-Medical',requirements:[req('physics',8),req('chemistry',8),req('biology',14)]},
 {id:'nat-ia',label:'NAT-IA · Arts / Humanities',requirements:[req('pakistan-studies',10),req('general-knowledge',10)]},
 {id:'nat-ics',label:'NAT-ICS · Computer Science',requirements:[req('physics',10),...CS_REQUIREMENTS,req('mathematics',10)]},
 {id:'nat-igs',label:'NAT-IGS · General Science',requirements:[req('mathematics',10),req('statistics',10),req('economics',10)]},
 {id:'nat-icom',label:'NAT-ICOM · Commerce',requirements:[req('accounting',10),req('commerce',10),req('economics',10)]},
] as const;
export type NATVariant=typeof NAT_VARIANTS[number]['id'];
export type NATIAChoice='islamiyat'|'ethics';
export function getCombination(id:unknown){
 if(id==='nat-ia-islamiyat'||id==='nat-ia-ethics'){
  const choice=id==='nat-ia-islamiyat'?'islamiyat':'ethics';
  return {id,label:'NAT-IA · '+SUBJECT_LABELS[choice],requirements:[...COMMON_REQUIREMENTS,req(choice,10),...NAT_VARIANTS[2].requirements]};
 }
 const variant=NAT_VARIANTS.find(v=>v.id===id&&v.id!=='nat-ia');
 return variant?{id:variant.id,label:variant.label,requirements:[...COMMON_REQUIREMENTS,...variant.requirements]}:undefined;
}
export const NAT_COMBINATIONS=['nat-ie','nat-im','nat-ia-islamiyat','nat-ia-ethics','nat-ics','nat-igs','nat-icom'].map(id=>getCombination(id)!);
export function validChapter(subject:NATSubject,chapter:string){const exact=[...COMMON_REQUIREMENTS,...CS_REQUIREMENTS].filter(r=>r.subject===subject);return exact.length===0||exact.some(r=>r.chapter===chapter);}
export const NAT_BLUEPRINT={version:NAT_VERSION,examCode:'nat-i',durationSeconds:NAT_DURATION_SECONDS,questions:90,marksCorrect:1,marksIncorrect:0,marksBlank:0,source:NAT_SOURCE,combinations:NAT_COMBINATIONS} as const;
export type EntryQuestion={id:string;subject:NATSubject;chapter:string;topicId:string;grade:11|12;stem:string;options:string[];correctIndex:number;explanation:string;source:string;difficulty:Difficulty;passageId?:string;passageText?:string;passagePosition?:number};
export type EntryMode='mock'|'practice';
export type EntryAttempt={id:string;mode:EntryMode;combination:string|null;subject:NATSubject|null;topic:string|null;version:string;status:'in_progress'|'completed';revision:number;started_at:string;deadline_at:string|null;completed_at:string|null;questions:EntryQuestion[];answers:Record<string,number>;score:number|null;correct_count:number|null;incorrect_count:number|null;skipped_count:number|null};
export type EntryAttemptPublic=Omit<EntryAttempt,'questions'>&{questions:(Pick<EntryQuestion,'subject'|'chapter'|'grade'|'stem'|'options'|'passageText'|'passageId'|'passagePosition'>&{correctIndex?:number;explanation?:string;source?:string;difficulty?:Difficulty})[];maxMarks:number;serverNow:string};
export type EntryTopic={id:string;subject:NATSubject;label:string;grade:11|12;count:number};
export type EntryCatalogue={topics:EntryTopic[];counts:Record<NATSubject,number>;passageGroups:number;requirements:Record<string,{subject:NATSubject;chapter:string|null;quota:number;count:number}[]>;mockReady:Record<string,boolean>};
