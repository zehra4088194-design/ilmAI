export type EntryPortalProfile={role?:unknown;isProfileComplete?:unknown}|null|undefined;
export const isEntryPortalPath=(pathname:string|null|undefined)=>pathname==='/entry-test'||Boolean(pathname?.startsWith('/entry-test/'));
export const canShowEntryPortalSwitch=(profile:EntryPortalProfile)=>profile?.role==='student'&&profile.isProfileComplete===true;
export const entryPortalTab=(tab:string|null|undefined):'prepare'|'progress'=>tab==='progress'?'progress':'prepare';

/** Keep examination context when moving between preparation, reading and progress. */
export function entryExamNavigationPath(href:string,pathname:string,examParam:string|null){
 const nat=pathname.startsWith('/entry-test/nat')||(pathname==='/entry-test/study'&&examParam==='nat');
 if(nat&&href==='/entry-test/study?exam=ecat')return '/entry-test/study?exam=nat';
 if(nat&&href==='/entry-test')return '/entry-test/nat';
 if(nat&&href.startsWith('/entry-test?'))return href.replace('/entry-test?','/entry-test/nat?');
 const mdcat=pathname.startsWith('/entry-test/mdcat')||(pathname==='/entry-test/study'&&examParam==='mdcat');
 if(href==='/entry-test/study?exam=ecat')return '/entry-test/study?exam='+(mdcat?'mdcat':'ecat');
 if(mdcat&&href==='/entry-test')return '/entry-test/mdcat';
 if(mdcat&&href.startsWith('/entry-test?'))return href.replace('/entry-test?','/entry-test/mdcat?');
 return href;
}
