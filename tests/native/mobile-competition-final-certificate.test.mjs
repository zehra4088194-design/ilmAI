// @vitest-environment node
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);const __dirname=fileURLToPath(new URL('.',import.meta.url));
import {test as vitestTest} from 'vitest';
const fs=require('node:fs'),path=require('node:path'),test=vitestTest,assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../node_modules');
const code=require(path.join(root,'typescript')).transpileModule(fs.readFileSync(path.join(__dirname,'../../src/lib/mobile-competition-final-certificate.ts'),'utf8'),{compilerOptions:{module:1,target:9}}).outputText;
const owner='10000000-0000-4000-8000-000000000001',comp='20000000-0000-4000-8000-000000000001',other='30000000-0000-4000-8000-000000000001';
const valid={version:'verified-competition-final-v1',proof:'server_scored_and_frozen',ownerId:owner,competitionId:comp,studentName:'Example Student',competitionTitle:'Example Daily',competitionType:'daily',startsAt:'2026-01-01T00:00:00Z',endsAt:'2026-01-01T01:00:00Z',completedAt:'2026-01-01T00:45:00Z',finalizedAt:'2026-01-01T01:01:00Z',rank:2,participants:10,percentile:80,score:9,maxScore:10};
let role,auth,anonymous,rpcError,rpcResult,pdfCalls,rpcCalls;
const mock={exports:{}};new Function('require','module','exports',code)(name=>{
 if(name==='server-only')return {};
 if(name==='zod')return require(path.join(root,'zod'));
 if(name==='@/lib/supabase/server')return {createClient:async()=>({auth:{getUser:async()=>({data:{user:auth?{id:owner,is_anonymous:anonymous}:null},error:null})},from(table){assert.equal(table,'profiles');return {select(fields){assert.equal(fields,'role');return this},eq(k,v){assert.equal(k,'id');assert.equal(v,owner);return this},maybeSingle:async()=>({data:{role},error:null})}},rpc:async(n,p)=>{assert.equal(n,'competition_certificate_finalized_for_me');assert.deepEqual(p,{p_competition_id:comp});rpcCalls++;return {data:rpcResult,error:rpcError};}})};
 if(name==='@/lib/supabase/mobile-context')return {mobileJson:(b,status)=>Response.json(b,{status})};
 if(name==='@/lib/competitions/types')return {COMPETITION_TYPE_LABEL:{daily:'Daily Challenge'}};
 if(name==='@/lib/competitions/certificate')return {generateCompetitionCertificatePdf:async data=>{pdfCalls++;assert.equal(data.rank,2);assert.equal(data.totalParticipants,10);return Buffer.from('%PDF-fixture');}};
 throw Error(name);
},mock,mock.exports);
const {validateFinalCertificate, mobileCompetitionFinalCertificate}=mock.exports;
function init(){role='student';auth=true;anonymous=false;rpcError=null;rpcResult=valid;pdfCalls=0;rpcCalls=0;}
function req(query='id='+comp){return {nextUrl:new URL('https://study.invalid/?'+query)};}
test('verified frozen own result accepted; no default rank',async()=>{init();const r=await mobileCompetitionFinalCertificate(req());assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/pdf');assert.equal(pdfCalls,1);assert.equal(await r.text(),'%PDF-fixture');});
test('cross-account, wrong contest, missing proof/rank, timing and score inconsistencies rejected',()=>{for(const changes of [{ownerId:other},{competitionId:other},{proof:undefined},{rank:null},{rank:0},{rank:11},{participants:1},{percentile:79},{score:12},{completedAt:'2026-01-01T01:01:00Z'},{finalizedAt:'2026-01-01T00:59:00Z'},{finalizedAt:'2099-01-01T00:00:00Z'},{version:'legacy'},{endsAt:'2099-01-01T00:00:00Z'}])assert.equal(validateFinalCertificate({...valid,...changes},owner,comp),null,JSON.stringify(changes));});
test('old backend absent RPC and legacy ranking data never generate a certificate',async()=>{init();rpcError={code:'PGRST202'};assert.equal((await mobileCompetitionFinalCertificate(req())).status,409);assert.equal(pdfCalls,0);init();rpcResult={rank:1,score:10,completed_at:'2026-01-01T00:45:00Z'};assert.equal((await mobileCompetitionFinalCertificate(req())).status,409);assert.equal(pdfCalls,0);});
test('unauthenticated, anonymous, nonstudent and invalid query fail before final lookup',async()=>{for(const patch of [{type:'auth',status:401},{type:'anon',status:401},{type:'role',status:403},{type:'query',status:400}]){init();if(patch.type==='auth')auth=false;if(patch.type==='anon')anonymous=true;if(patch.type==='role')role='teacher';const r=await mobileCompetitionFinalCertificate(req(patch.type==='query'?'id='+comp+'&owner='+other:'id='+comp));assert.equal(r.status,patch.status);assert.equal(rpcCalls,0);assert.equal(pdfCalls,0);}});
test('no verified own snapshot or error never emits PDF',async()=>{for(const x of [null,{...valid,ownerId:other},{...valid,finalizedAt:'2099-01-01T00:00:00Z'}]){init();rpcResult=x;assert.equal((await mobileCompetitionFinalCertificate(req())).status,409);assert.equal(pdfCalls,0);}init();rpcError={code:'XX000'};assert.equal((await mobileCompetitionFinalCertificate(req())).status,503);assert.equal(pdfCalls,0);});
