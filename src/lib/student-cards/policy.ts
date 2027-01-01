export type CardKind = 'school'|'college';
const tokenPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const validCardToken=(value:unknown):value is string=>typeof value==='string'&&tokenPattern.test(value);
export function studentCardPath(kind:CardKind,token:string):string {
  if(!validCardToken(token)||!['school','college'].includes(kind))throw new TypeError('Invalid student card locator.');
  return '/student-card/'+kind+'/'+token;
}
export function isStudentCardPath(path:unknown):path is string {
  if(typeof path!=='string')return false;
  const m=/^\/student-card\/(school|college)\/([^/]+)$/.exec(path);
  return !!m&&validCardToken(m[2]);
}
export function studentCardUrl(kind:CardKind,token:string):string {
  return 'https://ilmai.study'+studentCardPath(kind,token);
}
