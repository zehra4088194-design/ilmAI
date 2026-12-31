export type EntryPortalProfile={role?:unknown;isProfileComplete?:unknown}|null|undefined;
export const isEntryPortalPath=(pathname:string|null|undefined)=>pathname==='/entry-test'||Boolean(pathname?.startsWith('/entry-test/'));
export const canShowEntryPortalSwitch=(profile:EntryPortalProfile)=>profile?.role==='student'&&profile.isProfileComplete===true;
export const entryPortalTab=(tab:string|null|undefined):'prepare'|'progress'=>tab==='progress'?'progress':'prepare';
