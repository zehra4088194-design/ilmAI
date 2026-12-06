import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSourceBank } from '../src/lib/syllabus/source-bank.ts';

const item=(id,filename,type,body,mapping='Strong text match')=>`[${id}] Original number: 1 | Source type: ${type} | Source section: Exercise\nSource file: ${filename} | source lines 2–5\nMapping: ${mapping}\nSOURCE QUESTION AND ANSWER / OPTIONS (original wording):\n${body}\n`;
const a=item('C01-M-001','ch1_mcq.txt','MCQ','1. Example?\n(a) first (b) second (c) third (d) Both (a) and (b)\nSupplied correct option: D');
const b=item('C01-S-001','ch1_short.txt','Short','Q1. Same wording?\nAns. Source answer');
const c=item('C01-S-002','ch1_short.txt','Short','Q1. Same wording?\nAns. Different source answer','Provisional mapping');
const d=item('C01-S-003','ch1_short.txt','Short','Q1. Longer question?\nAns. See Q1.\nResolved source reference: C01-S-001');
const fixture=`INVENTORY: 4 source question occurrences from 2 TXT files.
CHAPTER 1: Example
A. CATEGORIZED QUESTION BANK — ACTUAL TEXTBOOK TOPIC HIERARCHY
------------------------------
1.1 Parent   [TOPIC ID: 01-T001]
Path: 1.1 Parent
Textbook printed page(s): 1, 2
Primary source questions: 1
[MCQ QUESTIONS — 1]
${a}
------------------------------
Child A   [TOPIC ID: 01-T002]
Path: 1.1 Parent > Child A
Textbook printed page(s): 1
Primary source questions: 1
[SHORT QUESTIONS — 1]
${b}
------------------------------
Child B   [TOPIC ID: 01-T003]
Path: 1.1 Parent > Child B
Textbook printed page(s): 2
Primary source questions: 2
Related source records (full text appears only in their primary topic): C01-S-001
[SHORT QUESTIONS — 1]
${c}
[INQUISITIVE QUESTIONS — 1]
${d}
B. FULL CHECKED TEXTBOOK SOURCE
${a}
`;
const flatten=nodes=>nodes.flatMap(n=>[...n.questions,...flatten(n.children)]);
test('preserves nested topics, independent occurrences, source type, raw answer and embedded MCQ references',()=>{
 const r=parseSourceBank(fixture),q=flatten(r.nodes);assert.equal(r.topicCount,3);assert.equal(r.chapterCount,1);assert.deepEqual(r.counts,{mcq:1,short:2,long:1});assert.equal(q.length,4);
 assert.equal(q[0].options[3],'Both (a) and (b)');assert.equal(q[0].correctIndex,3);assert.equal(q[1].text,q[2].text);assert.notEqual(q[1].key,q[2].key);assert.notEqual(q[1].source.topicId,q[2].source.topicId);assert.equal(q[3].source.originalType,'Short');assert.equal(q[3].type,'long');assert.equal(q[3].source.resolvedReferences[0],'C01-S-001');assert.equal(r.reviewCount,1);assert.deepEqual(r.nodes[0].children[0].children[1].source.relatedRecords,['C01-S-001']);assert.equal(q[0].source.lineStart,2);assert.equal(q[0].source.lineEnd,5);assert.equal(r.files.find(x=>x.filename==='ch1_short.txt').count,3);
});
for(const [name,modify,pattern] of [
 ['missing MCQ key',s=>s.replace('Supplied correct option: D',''),/MCQ key/],
 ['duplicate record',s=>s.replace('C01-S-002','C01-S-001'),/duplicate record/],
 ['invalid parent',s=>s.replace('Path: 1.1 Parent > Child B','Path: Wrong parent > Child B'),/topic path/],
 ['bad count',s=>s.replace('INVENTORY: 4','INVENTORY: 5'),/inventory count/],
 ['incorrect category count',s=>s.replace('[MCQ QUESTIONS — 1]','[MCQ QUESTIONS — 2]'),/category count/],
 ['truncated file',s=>s.split('B. FULL CHECKED TEXTBOOK SOURCE')[0],/reference section boundary/],
 ['invalid source range',s=>s.replace('source lines 2–5','source lines 5–2'),/invalid source range/],
])test('rejects '+name,()=>assert.throws(()=>parseSourceBank(modify(fixture)),pattern));
if(process.env.ILMAI_SOURCE_BANK_TEST_FILE)test('read-only full source inventory, unique IDs, keys and source provenance',()=>{
 const raw=readFileSync(process.env.ILMAI_SOURCE_BANK_TEST_FILE,'utf8'),r=parseSourceBank(raw),q=flatten(r.nodes);
 const expected=raw.match(/^INVENTORY:\s*(\d+) source question occurrences from (\d+) TXT files\./m);assert.ok(expected);assert.equal(r.questionCount,Number(expected[1]));assert.equal(r.files.length,Number(expected[2]));assert.equal(new Set(q.map(x=>x.key)).size,q.length);assert.ok(q.every(x=>x.source.originalBody&&x.source.lineEnd>=x.source.lineStart));assert.ok(q.filter(x=>x.type==='mcq').every(x=>x.options.length===4&&x.correctIndex>=0&&x.correctIndex<4));
 console.log(JSON.stringify({chapters:r.chapterCount,topics:r.topicCount,questions:r.questionCount,files:r.files.length,counts:r.counts,review:r.reviewCount,references:r.resolvedReferenceCount,inquisitive:r.inquisitiveCount}));
});
