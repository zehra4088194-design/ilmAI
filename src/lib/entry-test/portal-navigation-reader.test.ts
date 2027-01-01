import {describe,expect,it} from 'vitest';
import {entryExamNavigationPath} from './portal-navigation';
describe('study reader navigation preserves selected exam',()=>{
 it.each(['/entry-test/mdcat','/entry-test/study'])('retains MDCAT in %s',(current)=>{
  expect(entryExamNavigationPath('/entry-test',current,'mdcat')).toBe('/entry-test/mdcat');
  expect(entryExamNavigationPath('/entry-test?tab=progress',current,'mdcat')).toBe('/entry-test/mdcat?tab=progress');
  expect(entryExamNavigationPath('/entry-test/study?exam=ecat',current,'mdcat')).toBe('/entry-test/study?exam=mdcat');
  expect(entryExamNavigationPath('/entry-test/student',current,'mdcat')).toBe('/entry-test/student');
 });
 it('retains ECAT and unrelated Student return',()=>{
  expect(entryExamNavigationPath('/entry-test','/entry-test/study','ecat')).toBe('/entry-test');
  expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test',null)).toBe('/entry-test/study?exam=ecat');
 });
});
it('preserves NAT-I between preparation, progress and notes',()=>{
 expect(entryExamNavigationPath('/entry-test','/entry-test/nat',null)).toBe('/entry-test/nat');
 expect(entryExamNavigationPath('/entry-test?tab=progress','/entry-test/study','nat')).toBe('/entry-test/nat?tab=progress');
 expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test/nat',null)).toBe('/entry-test/study?exam=nat');
});

it('preserves NET and does not mix progress or notes',()=>{
 expect(entryExamNavigationPath('/entry-test','/entry-test/net',null)).toBe('/entry-test/net');
 expect(entryExamNavigationPath('/entry-test?tab=progress','/entry-test/study','net')).toBe('/entry-test/net?tab=progress');
 expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test/net',null)).toBe('/entry-test/study?exam=net');
});

it('preserves FAST entry and separate essay context',()=>{
 expect(entryExamNavigationPath('/entry-test','/entry-test/fast/essays',null)).toBe('/entry-test/fast');
 expect(entryExamNavigationPath('/entry-test?tab=progress','/entry-test/study','fast')).toBe('/entry-test/fast?tab=progress');
 expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test/fast',null)).toBe('/entry-test/study?exam=fast');
});

it('preserves USAT study and essay selection',()=>{expect(entryExamNavigationPath('/entry-test','/entry-test/usat/essays',null)).toBe('/entry-test/usat');expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test/usat',null)).toBe('/entry-test/study?exam=usat');});

it('preserves LAT study and essay selection',()=>{expect(entryExamNavigationPath('/entry-test','/entry-test/lat/essays',null)).toBe('/entry-test/lat');expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test/lat',null)).toBe('/entry-test/study?exam=lat');});

it('preserves GIKI study selection',()=>{expect(entryExamNavigationPath('/entry-test','/entry-test/giki',null)).toBe('/entry-test/giki');expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test/giki',null)).toBe('/entry-test/study?exam=giki');});
it('preserves PIEAS study selection',()=>{expect(entryExamNavigationPath('/entry-test','/entry-test/pieas',null)).toBe('/entry-test/pieas');expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test/pieas',null)).toBe('/entry-test/study?exam=pieas');});

it('preserves IBA study selection',()=>{expect(entryExamNavigationPath('/entry-test','/entry-test/iba',null)).toBe('/entry-test/iba');expect(entryExamNavigationPath('/entry-test/study?exam=ecat','/entry-test/iba',null)).toBe('/entry-test/study?exam=iba');});
