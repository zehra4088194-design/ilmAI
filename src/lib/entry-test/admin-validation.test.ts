import {describe,expect,it} from 'vitest';
import {validateImportItems} from './admin-validation';
import {ECAT_BLUEPRINT,ECAT_COMBINATIONS,mockQuota} from './official';
const fixture={subject:'math',grade:11,chapter:'Fixture chapter',stem:'Synthetic test stem?',options:['Fixture A','Fixture B','Fixture C','Fixture D'],correctIndex:0,explanation:'Synthetic explanation',source:'Test fixture provenance',rights:'original',rightsEvidence:'Authored for local tests'};
describe('entry admin import validation',()=>{
 it('preserves keys and requires correct provenance',()=>{
  expect(validateImportItems([fixture])).toMatchObject({errors:[],items:[{correctIndex:0,options:fixture.options}]});
  expect(validateImportItems([{...fixture,rights:'unlicensed'}]).errors).toHaveLength(1);
  expect(validateImportItems([{...fixture,rightsEvidence:''}]).errors).toHaveLength(1);
 });
 it('rejects ambiguous choices and unsafe keys',()=>{
  expect(validateImportItems([{...fixture,options:['a','A','b','c']}]).errors).toHaveLength(1);
  expect(validateImportItems([{...fixture,correctIndex:4}]).errors).toHaveLength(1);
  expect(validateImportItems([{...fixture,correctIndex:'0'}]).errors).toHaveLength(1);
 });
 it('does not accept input replacing system identity or source flags',()=>{
  expect(validateImportItems([{...fixture,owner_id:'someone'}]).errors).toHaveLength(1);
  expect(validateImportItems([{...fixture,grade:9}]).errors).toHaveLength(1);
  expect(validateImportItems([{...fixture,explanation:''}]).errors).toHaveLength(1);
  expect(validateImportItems([]).errors).toEqual([{row:0,code:'invalid_batch'}]);
  expect(validateImportItems(Array(101).fill(fixture)).errors).toEqual([{row:0,code:'invalid_batch'}]);
 });
 it('retains existing versioned blueprint and all exact quotas',()=>{
  expect(ECAT_BLUEPRINT.version).toBe('uet-ecat-2026');expect(ECAT_BLUEPRINT.durationSeconds).toBe(6000);
  expect(ECAT_BLUEPRINT.marksCorrect).toBe(4);expect(ECAT_BLUEPRINT.marksIncorrect).toBe(0);
  for(const c of ECAT_COMBINATIONS) expect(c.subjects.reduce((s,subject)=>s+mockQuota(subject),0)).toBe(100);
 });
});
