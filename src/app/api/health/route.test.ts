// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {GET} from './route';
describe('paired native Study deployment marker',()=>{
 it('reports API9 with no caching so Windows native release checks cannot accept old API8',async()=>{
    const r=await GET();expect(r.headers.get('cache-control')).toBe('no-store');expect(await r.json()).toMatchObject({status:'ok',service:'ilm-ai-web',mobileApi:9});
 });
});
