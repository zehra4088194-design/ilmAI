import type {SyllabusQuestion} from './policy';
export type GroupNode={id:string;parent_id:string|null;ancestor_ids:string[];sort_order:number;effective_enabled:boolean;source_metadata?:{nodeKind?:string}|null};
export type GroupRecord={id:string;node_id:string;source_metadata?:{originalNumber?:string}|null};
export function isQuestionGroup(n:GroupNode){return ['question group','سوال'].includes((n.source_metadata?.nodeKind??'').trim().toLowerCase());}
export function selectCompleteGroup(nodes:GroupNode[],records:GroupRecord[],active:SyllabusQuestion[],scope:string|null,random=Math.random){
 const inScope=nodes.filter(n=>!scope||n.ancestor_ids.includes(scope));
 const groups=inScope.filter(isQuestionGroup), groupIds=new Set(groups.map(n=>n.id));
 const top=groups.filter(n=>!n.ancestor_ids.some(id=>id!==n.id&&groupIds.has(id)));
 const activeById=new Map(active.map(q=>[q.id,q])),order=new Map(nodes.map((n,i)=>[n.id,i]));
 const choices:{groupId:string;questions:SyllabusQuestion[]}[]=[];
 for(const group of top){
  const members=inScope.filter(n=>n.ancestor_ids.includes(group.id)), ids=new Set(members.map(n=>n.id));
  if(!members.every(n=>n.effective_enabled))continue;
  const items=records.filter(r=>ids.has(r.node_id));
  if(!items.length||items.length>120||items.some(r=>!activeById.has(r.id)))continue;
  // A part with no question anywhere beneath it is an unfinished question group.
  const occupied=new Set<string>();const byNode=new Map(members.map(n=>[n.id,n]));
  for(const item of items)for(const id of byNode.get(item.node_id)?.ancestor_ids??[])occupied.add(id);
  if(members.some(n=>['part','subpart','جزو'].includes((n.source_metadata?.nodeKind??'').trim().toLowerCase())&&!occupied.has(n.id)))continue;
  items.sort((a,b)=>(order.get(a.node_id)??0)-(order.get(b.node_id)??0)||String(a.source_metadata?.originalNumber??'').localeCompare(String(b.source_metadata?.originalNumber??''),undefined,{numeric:true})||a.id.localeCompare(b.id));
  choices.push({groupId:group.id,questions:items.map(r=>activeById.get(r.id)!)});
 }
 return choices[Math.min(choices.length-1,Math.max(0,Math.floor(random()*choices.length)))]??null;
}
