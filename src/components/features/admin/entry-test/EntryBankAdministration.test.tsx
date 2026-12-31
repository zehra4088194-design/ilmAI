import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {EntryBankAdministration} from './EntryBankAdministration';
const fixture={subject:'math',grade:11,chapter:'Fixture chapter',stem:'Synthetic test item',options:['Fixture A','Fixture B','Fixture C','Fixture D'],correctIndex:0,explanation:'Synthetic explanation',source:'Fixture source',rights:'original',rightsEvidence:'Authored for local tests'};
const batch={id:'fixture-id',label:'Synthetic draft',status:'draft',exam_version:'uet-ecat-2026',item_count:1,created_at:'2026-01-01',review_note:null};
const data={blueprints:[{version:'uet-ecat-2026',label:'UET ECAT 2026 practice',status:'active',revision:1,source_url:'https://example.invalid',configuration:{questions:100,durationSeconds:6000}}],batches:[batch],catalogueCount:42,englishPassageGroups:0};
let calls:unknown[];
beforeEach(()=>{calls=[];vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
 let result:unknown=data;
 if(url.includes('?batch='))result={batch,items:[{position:1,question:fixture}]};
 else if(init?.body){const body=JSON.parse(String(init.body));calls.push(body);result={valid:true,errors:[],batchId:'fixture-id'};}
 return {ok:true,json:async()=>result} as Response;
}));});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
describe('admin bank staging UI',()=>{
 it('does not activate on validation or draft saving',async()=>{
   render(<EntryBankAdministration/>);await screen.findByText('Current eligible catalogue');
   const save=screen.getByRole('button',{name:'Save as private draft'});expect(save).toBeDisabled();
   fireEvent.change(screen.getByLabelText('Question JSON'),{target:{value:JSON.stringify([fixture])}});
   fireEvent.change(screen.getByLabelText('Draft label'),{target:{value:'Synthetic draft'}});
   fireEvent.click(screen.getByRole('button',{name:'Validate JSON'}));
   await screen.findByText('1 structurally valid');
   expect(save).toBeDisabled();
   fireEvent.click(screen.getByLabelText('I have permission to use every question and supplied the evidence.'));
   await waitFor(()=>expect(save).toBeEnabled());fireEvent.click(save);
   await screen.findByText('Synthetic test item');
   expect(calls).toEqual([expect.objectContaining({action:'validate'}),expect.objectContaining({action:'stage',rightsConfirmed:true})]);
   expect(screen.getByRole('button',{name:'Approve & activate batch'})).toBeDisabled();
 });
 it('requires a review note and confirmation for activation',async()=>{
   render(<EntryBankAdministration/>);await screen.findByText('Current eligible catalogue');
   fireEvent.click(screen.getByRole('button',{name:'Open batch'}));await screen.findByText('Synthetic test item');
   const approve=screen.getByRole('button',{name:'Approve & activate batch'});expect(approve).toBeDisabled();
   fireEvent.change(screen.getByLabelText('Review note'),{target:{value:'Fixture review complete'}});
   fireEvent.click(screen.getByLabelText('I reviewed the full draft, answer keys, explanations and source rights, and confirm this decision.'));
   await waitFor(()=>expect(approve).toBeEnabled());fireEvent.click(approve);
   await waitFor(()=>expect(calls).toContainEqual(expect.objectContaining({action:'review',decision:'approved',expectedCount:1,reviewConfirmed:true})));
 });
});
