import { describe,it,expect } from 'vitest';
import { showManagedPageAds } from './page-placement';
describe('fixed page promotion exclusions',()=>{it('allows normal content',()=>{expect(showManagedPageAds('/dashboard')).toBe(true);expect(showManagedPageAds('/library')).toBe(true);});it('excludes sensitive routes',()=>{for(const path of ['/kids/rewards','/teacher/tests','/admin','/login','/checkout','/full-test','/quizzes','/resource-test-builder/library/a'])expect(showManagedPageAds(path)).toBe(false);});});
