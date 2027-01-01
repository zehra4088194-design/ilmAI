import 'server-only';
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
const signature=(value:string)=>{
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)throw Error('Import confirmation service unavailable.');
 return createHmac('sha256',key).update('ilmai-native-bulk-import-v1\0'+value).digest('hex');
};
export function importBodyHash(kind:string,org:string,mode:string,csv:string,year:string,section:string,invites:readonly string[]=[]){
 return createHash('sha256').update(JSON.stringify({kind,org,mode,csv,year,section,invites:[...invites].sort()})).digest('hex');
}
export function makeImportProof(owner:string,hash:string,now=Date.now()){
 const expires=now+5*60*1000,value=owner+'.'+hash+'.'+expires;
 return expires+'.'+signature(value);
}
export function verifyImportProof(proof:string,owner:string,hash:string,now=Date.now()){
 try{
  const segments=proof.split('.');if(segments.length!==2)return false;const [raw,mac]=segments;const expires=Number(raw);if(raw!==String(expires))return false;
  if(!Number.isSafeInteger(expires)||expires<now||expires>now+5*60*1000||!mac||!/^[0-9a-f]{64}$/.test(mac))return false;
  return timingSafeEqual(Buffer.from(mac,'hex'),Buffer.from(signature(owner+'.'+hash+'.'+expires),'hex'));
 }catch{return false;}
}
