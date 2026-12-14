import {describe,it,expect} from 'vitest';
import {selectCompleteGroup,type GroupNode,type GroupRecord} from './groups';
import type {SyllabusQuestion} from './policy';
const node=(id:string,anc:string[],kind:string,enabled=true):GroupNode=>({id,parent_id:anc.at(-1)??null,ancestor_ids:[...anc,id],sort_order:0,effective_enabled:enabled,source_metadata:{nodeKind:kind}});
const nodes=[node('ex',[],'Exercise'),node('g',['ex'],'Question group'),node('p1',['ex','g'],'Part'),node('p2',['ex','g'],'Part')];
const records:GroupRecord[]=[{id:'a',node_id:'p1'},{id:'b',node_id:'p2'}];
const active:SyllabusQuestion[]=records.map(r=>({...r,question_type:'numerical',question_text:'Solve',options:[],correct_index:null,model_answer:'4',explanation:'',marks:1,difficulty:'MEDIUM'}));
describe('complete question groups',()=>{
 it('selects all parts in hierarchy order',()=>expect(selectCompleteGroup(nodes,records,active,'ex',()=>0)?.questions.map(q=>q.id)).toEqual(['a','b']));
 it('rejects a group with an unapproved part',()=>expect(selectCompleteGroup(nodes,records,active.slice(0,1),'ex',()=>0)).toBeNull());
 it('rejects an unfinished part',()=>expect(selectCompleteGroup(nodes,records.slice(0,1),active,'ex',()=>0)).toBeNull());
 it('rejects a disabled part and a scope selecting only a part',()=>{expect(selectCompleteGroup(nodes.map(n=>n.id==='p2'?{...n,effective_enabled:false}:n),records,active,'ex')).toBeNull();expect(selectCompleteGroup(nodes,records,active,'p1')).toBeNull();});
});
