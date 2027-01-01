// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
const m=vi.hoisted(()=>({user:'student' as string|null,access:vi.fn(),legacy:vi.fn(),catalogue:vi.fn(),natCatalogue:vi.fn(),netCatalogue:vi.fn(),fastCatalogue:vi.fn(),usatCatalogue:vi.fn(),latCatalogue:vi.fn(),gikiCatalogue:vi.fn(),pieasCatalogue:vi.fn(),ibaCatalogue:vi.fn(),from:vi.fn(),rpc:vi.fn(),eq:vi.fn(),select:vi.fn(),order:vi.fn(),range:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:m.user?{id:m.user}:null},error:null})}})}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:m.from,rpc:m.rpc})}));
vi.mock('@/lib/entry-test/access.server',()=>({entryPortalAccess:m.access}));
vi.mock('@/lib/syllabus/legacy-access',()=>({legacyQuestionAccessAllowed:m.legacy}));
vi.mock('@/lib/mdcat/bank.server',()=>({entryCatalogue:m.catalogue}));
vi.mock('@/lib/nat/bank.server',()=>({entryCatalogue:m.natCatalogue}));
vi.mock('@/lib/net/bank.server',()=>({entryCatalogue:m.netCatalogue}));
vi.mock('@/lib/fast/bank.server',()=>({entryCatalogue:m.fastCatalogue}));
vi.mock('@/lib/usat/bank.server',()=>({entryCatalogue:m.usatCatalogue}));
vi.mock('@/lib/lat/bank.server',()=>({entryCatalogue:m.latCatalogue}));
vi.mock('@/lib/giki/bank.server',()=>({entryCatalogue:m.gikiCatalogue}));
vi.mock('@/lib/pieas/bank.server',()=>({entryCatalogue:m.pieasCatalogue}));
vi.mock('@/lib/iba/bank.server',()=>({entryCatalogue:m.ibaCatalogue}));
import {GET} from './route';
const request=(query:string)=>new NextRequest('https://study.invalid/api/entry-test/study?'+query);
const item=(i:number)=>({id:'q'+i,subject:'math',chapter:'Algebra',topic_id:'11:algebra',grade:11,stem:'Unique synthetic question '+i,options:['one','two','three','four'],correct_index:1,explanation:'Verified synthetic explanation',source:'Fixture'});
const chapter='exam=ecat&action=part&subject=math&topic=11%3Aalgebra&kind=chapter&part=2';
beforeEach(()=>{
 vi.clearAllMocks();m.user='student';m.access.mockResolvedValue('eligible');m.legacy.mockResolvedValue(true);
 m.range.mockResolvedValue({data:Array.from({length:20},(_,i)=>item(i)),error:null,count:42});
 m.from.mockImplementation(()=>{const chain={select:(...args:unknown[])=>{m.select(...args);return chain;},eq:(...args:unknown[])=>{m.eq(...args);return chain;},order:(...args:unknown[])=>{m.order(...args);return chain;},range:m.range};return chain;});
 m.rpc.mockResolvedValue({data:{topics:[],englishPassageGroups:2},error:null});m.catalogue.mockResolvedValue({topics:[]});
});
describe('Entry study reader authorization and bounded parts',()=>{
 it('denies anonymous or denied students with no question access',async()=>{
  m.user=null;expect((await GET(request(chapter))).status).toBe(401);
  m.user='student';m.access.mockResolvedValue('denied');expect((await GET(request(chapter))).status).toBe(403);
  m.access.mockResolvedValue('unavailable');expect((await GET(request(chapter))).status).toBe(503);
  expect(m.from).not.toHaveBeenCalled();expect(m.rpc).not.toHaveBeenCalled();
 });
 it('uses bounded read-only chapter parts with explicit correct answer and no-store',async()=>{
  const r=await GET(request(chapter));expect(r.status).toBe(200);
  const d=await r.json();expect(d).toMatchObject({part:2,parts:3,total:42,passage:null});
  expect(d.questions).toHaveLength(20);expect(d.questions[0]).toMatchObject({correctIndex:1,explanation:'Verified synthetic explanation'});
  expect(d.questions[0]).not.toHaveProperty('source');expect(m.from).toHaveBeenCalledWith('entry_test_standalone_bank_rows');
  expect(m.eq).toHaveBeenCalledWith('subject','math');expect(m.eq).toHaveBeenCalledWith('topic_id','11:algebra');expect(m.range).toHaveBeenCalledWith(20,39);expect(m.rpc).not.toHaveBeenCalled();expect(r.headers.get('Cache-Control')).toContain('no-store');
 });
 it('honors textbook switch and keeps MDCAT and board stock separate',async()=>{
  m.legacy.mockResolvedValue(false);expect((await GET(request(chapter))).status).toBe(200);expect(m.eq).toHaveBeenCalledWith('origin','original');
  vi.clearAllMocks();m.range.mockResolvedValue({data:[{...item(0),subject:'biology',difficulty:'moderate'}],error:null,count:1});
  const r=await GET(request('exam=mdcat&action=part&subject=biology&kind=chapter&topic=11%3Aalgebra&part=1'));
  expect(r.status).toBe(200);expect(m.from).toHaveBeenCalledWith('mdcat_bank_rows');expect(m.legacy).not.toHaveBeenCalled();
 });
 it('reads metadata only, no attempt/progress action',async()=>{
  expect((await GET(request('exam=ecat&action=catalogue'))).status).toBe(200);
  expect(m.rpc).toHaveBeenCalledWith('entry_test_study_catalogue',{p_owner:'student',p_allow_textbook:true});expect(m.from).not.toHaveBeenCalled();
  expect((await GET(request('exam=mdcat&action=catalogue'))).status).toBe(200);expect(m.catalogue).toHaveBeenCalledWith('student');
 });
 it('only returns coherent groups of 10 linked English questions',async()=>{
  const passageText='This synthetic paragraph is deliberately long enough for a review test. '.repeat(2);
  const rows=Array.from({length:10},(_,i)=>({...item(i),subject:'english',passage_id:'group1',passage_text:passageText,passage_source:'Fixture',passage_position:i+1}));
  m.range.mockResolvedValue({data:rows,error:null,count:20});
  const query='exam=ecat&action=part&subject=english&kind=passage&part=2';
  const r=await GET(request(query));expect(r.status).toBe(200);expect(await r.json()).toMatchObject({passage:passageText,parts:2,questions:expect.arrayContaining([expect.objectContaining({correctIndex:1})])});
  expect(m.from).toHaveBeenCalledWith('entry_test_passage_bank_rows');expect(m.range).toHaveBeenCalledWith(10,19);
  m.range.mockResolvedValue({data:[...rows.slice(0,9),{...rows[9],passage_id:'other'}],error:null,count:20});expect((await GET(request(query))).status).toBe(503);
  m.range.mockResolvedValue({data:rows.slice(0,9),error:null,count:19});expect((await GET(request(query))).status).toBe(503);
 });
 it.each([chapter+'&ownerId=victim',chapter.replace('part=2','part=0'),chapter.replace('part=2','part=9000'),chapter.replace('subject=math','subject=history'),chapter.replace('exam=ecat','exam=mdcat'),'exam=mdcat&action=part&subject=english&kind=passage&part=1'])('rejects invalid or cross-exam parameters %s',async(query)=>{
  expect((await GET(request(query))).status).toBe(400);expect(m.from).not.toHaveBeenCalled();
 });
 it('handles empty and out-of-range parts without inventing questions',async()=>{
  m.range.mockResolvedValue({data:[],error:null,count:0});
  expect((await GET(request(chapter))).status).toBe(404);
  const r=await GET(request(chapter.replace('part=2','part=1')));expect(r.status).toBe(200);expect(await r.json()).toMatchObject({questions:[],total:0,parts:0});
 });
});

it('reads NAT-I five-question passage as one part from independent view',async()=>{
 const text='A synthetic NAT-I comprehension paragraph for this fixture. '.repeat(2);
 const rows=Array.from({length:5},(_,i)=>({...item(i),subject:'english',chapter:'Comprehension',difficulty:'easy',passage_id:'nat-group',passage_text:text,passage_position:i+1}));
 m.range.mockResolvedValue({data:rows,error:null,count:10});
 const r=await GET(request('exam=nat&action=part&subject=english&kind=passage&part=2'));expect(r.status).toBe(200);
 expect(await r.json()).toMatchObject({passage:text,parts:2,total:10,questions:expect.arrayContaining([expect.objectContaining({correctIndex:1})])});
 expect(m.from).toHaveBeenCalledWith('nat_passage_bank_rows');expect(m.range).toHaveBeenCalledWith(5,9);
});

it('reads NET only from reviewed NET rows, hides case IDs, and fails closed for malformed content',async()=>{
 m.netCatalogue.mockResolvedValue({topics:[{id:'11:algebra'}]});
 const catalogue=await GET(request('exam=net&action=catalogue'));expect(catalogue.status).toBe(200);expect(await catalogue.json()).toEqual({topics:[{id:'11:algebra'}],englishPassageGroups:0});
 expect(m.netCatalogue).toHaveBeenCalledWith('student');
 const query='exam=net&action=part&subject=mathematics&kind=chapter&topic=11%3Aalgebra&part=1';
 m.range.mockResolvedValue({data:[{...item(0),subject:'mathematics',difficulty:'moderate',case_group_id:'net-math-case'}],error:null,count:1});
 const r=await GET(request(query));expect(r.status).toBe(200);const body=await r.json();expect(body.questions).toHaveLength(1);expect(body.questions[0]).not.toHaveProperty('caseGroupId');expect(m.from).toHaveBeenCalledWith('net_bank_rows');
 m.range.mockResolvedValue({data:[{...item(0),subject:'mathematics',difficulty:'bad'}],error:null,count:1});
 expect((await GET(request(query))).status).toBe(503);
 expect((await GET(request('exam=net&action=part&subject=english&kind=passage&part=1'))).status).toBe(400);
});

it('FAST reader stays separate, hides case ID, and fails closed for unsupported passage mode',async()=>{
 m.fastCatalogue.mockResolvedValue({topics:[{id:'11:algebra'}]});
 const catalogue=await GET(request('exam=fast&action=catalogue'));expect(catalogue.status).toBe(200);expect(await catalogue.json()).toEqual({topics:[{id:'11:algebra'}],englishPassageGroups:0});
 expect(m.fastCatalogue).toHaveBeenCalledWith('student');
 const query='exam=fast&action=part&subject=basic-math&kind=chapter&topic=11%3Aalgebra&part=1';
 m.range.mockResolvedValue({data:[{...item(0),subject:'basic-math',difficulty:'moderate',case_group_id:'fast-math-case'}],error:null,count:1});
 const r=await GET(request(query));expect(r.status).toBe(200);const body=await r.json();expect(body.questions).toHaveLength(1);expect(body.questions[0]).not.toHaveProperty('caseGroupId');expect(m.from).toHaveBeenCalledWith('fast_bank_rows');
 expect((await GET(request('exam=fast&action=part&subject=english&kind=passage&part=1'))).status).toBe(400);
});

it('USAT reader stays separate, hides case ID, and fails closed for unsupported passage mode',async()=>{
 m.usatCatalogue.mockResolvedValue({topics:[{id:'11:algebra'}]});
 const catalogue=await GET(request('exam=usat&action=catalogue'));expect(catalogue.status).toBe(200);expect(await catalogue.json()).toEqual({topics:[{id:'11:algebra'}],englishPassageGroups:0});
 expect(m.usatCatalogue).toHaveBeenCalledWith('student');
 const query='exam=usat&action=part&subject=mathematics&kind=chapter&topic=11%3Aalgebra&part=1';
 m.range.mockResolvedValue({data:[{...item(0),subject:'mathematics',difficulty:'moderate',case_group_id:'usat-math-case'}],error:null,count:1});
 const r=await GET(request(query));expect(r.status).toBe(200);const body=await r.json();expect(body.questions).toHaveLength(1);expect(body.questions[0]).not.toHaveProperty('caseGroupId');expect(m.from).toHaveBeenCalledWith('usat_bank_rows');
 expect((await GET(request('exam=usat&action=part&subject=english&kind=passage&part=1'))).status).toBe(400);
});

it('LAT reader stays separate, hides case ID, and fails closed for unsupported passage mode',async()=>{
 m.latCatalogue.mockResolvedValue({topics:[{id:'11:algebra'}]});
 const catalogue=await GET(request('exam=lat&action=catalogue'));expect(catalogue.status).toBe(200);expect(await catalogue.json()).toEqual({topics:[{id:'11:algebra'}],englishPassageGroups:0});
 expect(m.latCatalogue).toHaveBeenCalledWith('student');
 const query='exam=lat&action=part&subject=mathematics&kind=chapter&topic=11%3Aalgebra&part=1';
 m.range.mockResolvedValue({data:[{...item(0),subject:'mathematics',difficulty:'moderate',case_group_id:'lat-math-case'}],error:null,count:1});
 const r=await GET(request(query));expect(r.status).toBe(200);const body=await r.json();expect(body.questions).toHaveLength(1);expect(body.questions[0]).not.toHaveProperty('caseGroupId');expect(m.from).toHaveBeenCalledWith('lat_bank_rows');
 expect((await GET(request('exam=lat&action=part&subject=english&kind=passage&part=1'))).status).toBe(400);
});

it('GIKI reader uses separate authenticated bank',async()=>{m.gikiCatalogue.mockResolvedValue({topics:[{id:'11:vectors'}]});const catalogue=await GET(request('exam=giki&action=catalogue'));expect(catalogue.status).toBe(200);expect(m.gikiCatalogue).toHaveBeenCalledWith('student');m.range.mockResolvedValue({data:[{...item(0),subject:'mathematics',chapter:'Vectors',topic_id:'11:vectors',difficulty:'moderate',case_group_id:'giki-math-case'}],error:null,count:1});const result=await GET(request('exam=giki&action=part&subject=mathematics&kind=chapter&topic=11%3Avectors&part=1'));expect(result.status).toBe(200);expect(m.from).toHaveBeenCalledWith('giki_bank_rows');expect((await result.json()).questions[0]).not.toHaveProperty('caseGroupId');});
it('PIEAS reader uses separate authenticated bank',async()=>{m.pieasCatalogue.mockResolvedValue({topics:[{id:'9:vectors'}]});const catalogue=await GET(request('exam=pieas&action=catalogue'));expect(catalogue.status).toBe(200);expect(m.pieasCatalogue).toHaveBeenCalledWith('student');m.range.mockResolvedValue({data:[{...item(0),subject:'mathematics-ssc',grade:9,chapter:'Vectors',topic_id:'9:vectors',difficulty:'moderate',case_group_id:'pieas-math-case'}],error:null,count:1});const result=await GET(request('exam=pieas&action=part&subject=mathematics-ssc&kind=chapter&topic=9%3Avectors&part=1'));expect(result.status).toBe(200);expect(m.from).toHaveBeenCalledWith('pieas_bank_rows');expect((await result.json()).questions[0]).not.toHaveProperty('caseGroupId');});

it('IBA reader stays in its own bank with canonical grade/topic',async()=>{m.ibaCatalogue.mockResolvedValue({topics:[{id:'11:algebra'}]});const c=await GET(request('exam=iba&action=catalogue'));expect(c.status).toBe(200);expect(m.ibaCatalogue).toHaveBeenCalledWith('student');m.range.mockResolvedValue({data:[{...item(0),subject:'mathematics',grade:11,chapter:'Algebra',topic_id:'11:algebra',difficulty:'moderate',case_group_id:'iba-math-case'}],error:null,count:1});const r=await GET(request('exam=iba&action=part&subject=mathematics&kind=chapter&topic=11%3Aalgebra&part=1'));expect(r.status).toBe(200);expect(m.from).toHaveBeenCalledWith('iba_bank_rows');expect((await r.json()).questions[0]).not.toHaveProperty('caseGroupId');});
