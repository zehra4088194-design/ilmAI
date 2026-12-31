// @vitest-environment node
import {afterEach, describe, expect, it, vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(data:unknown)=>Response.json(data)}));
import { mobileStoreCatalog } from './mobile-store-catalog';
afterEach(()=>vi.unstubAllGlobals());
describe('native physical Store',()=>{
 it('does not expose digital or malformed links even if the upstream returns them',async()=>{
   vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
     const type=new URL(url).searchParams.get('productType');
     return Response.json({items:[{id:'1',slug:'book-9',productType:type,title:'Printed book'},{id:'2',slug:'app',productType:'app',title:'Software'},{id:'3',slug:'../checkout',productType:type,title:'Bad link'}]});
   }));
   const body=await (await mobileStoreCatalog()).json();
   expect(body.items).toEqual([{id:'1',title:'Printed book',type:'physical',href:'https://ilmai.store/store/book-9'}]);
 });
});
