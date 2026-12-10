import { createHmac,randomUUID,timingSafeEqual } from 'node:crypto';
export const AD_COUNT=2;
export const AD_VIEW_MS=3000;
const LIFETIME=10*60*1000;
type Claim={user:string;id:string;ads:string[];step:0|1|2;started:number;expires:number};
function key(){const secret=process.env.TEACHER_AD_GATE_SECRET||process.env.SUPABASE_SERVICE_ROLE_KEY||'';if(secret.length<24)throw Error('Teacher ad gate not configured');return createHmac('sha256',secret).update('ilmai:teacher-house-ad-gate:v1').digest();}
function sign(c:Claim){const body=Buffer.from(JSON.stringify(c)).toString('base64url');return body+'.'+createHmac('sha256',key()).update(body).digest('base64url');}
export function readAdTicket(token:unknown,user:string,now=Date.now()):Claim|null {
 if(typeof token!=='string'||token.length>2048)return null;
 try{const [body,mac,extra]=token.split('.');if(!body||!mac||extra)return null;const actual=Buffer.from(mac,'base64url');const expected=createHmac('sha256',key()).update(body).digest();if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;
 const c=JSON.parse(Buffer.from(body,'base64url').toString()) as Claim;
 if(c.user!==user||c.expires<=now||c.started>now||!Array.isArray(c.ads)||new Set(c.ads).size!==AD_COUNT||![0,1,2].includes(c.step))return null;return c;
 }catch{return null;}
}
export function startAdTicket(user:string,ads:string[],now=Date.now()){if(ads.length!==AD_COUNT||new Set(ads).size!==AD_COUNT)throw Error('Two distinct ads required');return sign({user,id:randomUUID(),ads,step:0,started:now,expires:now+LIFETIME});}
export function advanceAdTicket(token:unknown,user:string,adId:unknown,now=Date.now()){const c=readAdTicket(token,user,now);if(!c||c.step>=AD_COUNT||c.ads[c.step]!==adId||now-c.started<AD_VIEW_MS)return null;return sign({...c,step:(c.step+1) as 1|2,started:now});}
export function completedAdTicket(token:unknown,user:string,now=Date.now()){const c=readAdTicket(token,user,now);return c?.step===AD_COUNT?c:null;}
