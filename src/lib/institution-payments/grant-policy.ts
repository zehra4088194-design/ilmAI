export type InstitutionScope = 'management' | 'institution_wide';
const STAFF=new Set(['owner','admin','coordinator','admissions','teacher','faculty','staff','accountant']);
const ALL=new Set([...STAFF,'student','parent']);
/** A missing/inactive/unrecognized membership is never a paid entitlement. */
export function institutionRolesEligible(roles:readonly string[],scope:InstitutionScope):boolean{
 return roles.some(role=>(scope==='institution_wide'?ALL:STAFF).has(role));
}
export function institutionScope(value:unknown):InstitutionScope{
 return value==='institution_wide'?'institution_wide':'management';
}
