import { describe,it,expect,vi,afterEach } from 'vitest';
import { startAdTicket,advanceAdTicket,completedAdTicket } from './ad-gate';
afterEach(()=>vi.unstubAllEnvs());
describe('two house promotion gate',()=>{
 it('rejects early, wrong user, wrong ad, tampering and incomplete ticket',()=>{
  vi.stubEnv('TEACHER_AD_GATE_SECRET','test-secret-abcdefghijklmnopqrstuvwxyz');
  const a=startAdTicket('teacher',['a','b'],1000);
  expect(completedAdTicket(a,'teacher',1000)).toBeNull();
  expect(advanceAdTicket(a,'teacher','a',3999)).toBeNull();
  expect(advanceAdTicket(a,'other','a',4000)).toBeNull();
  expect(advanceAdTicket(a,'teacher','b',4000)).toBeNull();
  const b=advanceAdTicket(a,'teacher','a',4000)!;
  expect(advanceAdTicket(b,'teacher','b',6999)).toBeNull();
  const c=advanceAdTicket(b,'teacher','b',7000)!;
  expect(completedAdTicket(c,'teacher',7000)?.step).toBe(2);
  expect(completedAdTicket(c+'x','teacher',7000)).toBeNull();
  expect(completedAdTicket(c,'teacher',700000)).toBeNull();
 });
 it('needs distinct creative ids',()=>{vi.stubEnv('TEACHER_AD_GATE_SECRET','test-secret-abcdefghijklmnopqrstuvwxyz');expect(()=>startAdTicket('teacher',['a','a'])).toThrow();});
});
