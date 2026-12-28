import { expect, it } from 'vitest';
import { adjacentBannerIndex, shuffleBanners } from './rotation';

it('shuffles without mutation or omission and rotates every item once before wrapping',()=>{
  const original=Array.from({length:12},(_,i)=>({id:String(i)}));
  const shuffled=shuffleBanners(original,()=>0);
  expect(shuffled).not.toEqual(original);
  expect([...shuffled].sort((a,b)=>Number(a.id)-Number(b.id))).toEqual(original);
  expect(original[0].id).toBe('0');
  let at=0; const seen=new Set<string>();
  for(let i=0;i<12;i++){
    seen.add(shuffled[at].id);
    at=adjacentBannerIndex(shuffled,at,1,new Set())!;
  }
  expect(seen.size).toBe(12); expect(at).toBe(0);
});
it('skips failed images and handles single/no eligible neighbors in either direction',()=>{
  const list=[{id:'a'},{id:'b'},{id:'c'}];
  expect(adjacentBannerIndex(list,0,1,new Set(['b']))).toBe(2);
  expect(adjacentBannerIndex(list,0,-1,new Set(['c']))).toBe(1);
  expect(adjacentBannerIndex(list,0,1,new Set(['b','c']))).toBeNull();
  expect(adjacentBannerIndex([list[0]],0,1,new Set())).toBeNull();
});
