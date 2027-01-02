import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const hubs=['EntryTestHub','MDCATHub','NATHub','NETHub','FASTHub','USATHub','LATHub','GIKIHub','PIEASHub','IBAHub'];
describe('student entry preparation does not display inventory totals',()=>{
 it.each(hubs)('%s keeps requested counts and readiness gating, not bank stock',name=>{
  const source=readFileSync(resolve(process.cwd(),'src/components/features/entry-test',name+'.tsx'),'utf8');
  expect(source).not.toContain('Verified question stock');
  expect(source).not.toContain('({data.catalogue.counts[s]})');
  expect(source).not.toContain('({t.count})');
  expect(source).not.toContain('>{data.catalogue.counts[s]}</p>');
  expect(source).not.toContain('Only {availablePractice}');
  expect(source).not.toContain('{r.count} ready');
  expect(source).not.toContain('${data.catalogue.counts[s]} ready');
  expect(source).not.toContain('${data.catalogue.englishPassageGroups} group(s) ready');
  expect(source).toContain('[5,10,20,30]');
  expect(source).toContain('disabled={busy||availablePractice<');
  expect(source).toContain('disabled={busy||!available||!validDuration}');
  expect(source).toContain('Not enough reviewed questions for this selection.');
 });
});
