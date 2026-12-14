import { describe,it,expect } from 'vitest';
import {summarizeNodeAvailability,topicBelongsToSelection} from './policy';
describe('approved nested topic scope',()=>{
 it('counts each question once per ancestor including chapter and exercise',()=>{const a={id:'a',ancestor_ids:['c','e','p'],question_type:'numerical'};const b={id:'b',ancestor_ids:['c','e'],question_type:'short'};const c=summarizeNodeAvailability([a,b,a]);expect(c.c).toEqual({mcq:0,short:1,long:0,numerical:1});expect(c.e).toEqual(c.c);expect(c.p.numerical).toBe(1);});
 it('rejects excluded and cross-chapter topics or ambiguous chapter scope',()=>{const n={id:'p',ancestor_ids:['c','e','p'],effective_enabled:true};expect(topicBelongsToSelection(n,['c'])).toBe(true);expect(topicBelongsToSelection(n,['x'])).toBe(false);expect(topicBelongsToSelection(n,['c','x'])).toBe(false);expect(topicBelongsToSelection({...n,effective_enabled:false},['c'])).toBe(false);});
});
