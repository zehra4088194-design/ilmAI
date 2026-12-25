import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/features/ai-selector/AIProviderSelector', () => ({ AIProviderSelector: () => null }));
vi.mock('@/components/features/ocr/ScanUpload', () => ({ ScanUpload: () => null }));
vi.mock('@/components/features/ai/AiAnswerRenderer', () => ({ AiAnswerRenderer: () => null }));
import { FullTestSetup } from './index';

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true, json: async () => ({ status: 'success', data: {
      title: 'Current Maths', totalMarks: 3, timeAllowed: 15, source: 'verified-question-bank',
      mcqs:[{q:'Source MCQ',opts:['A','B','C','D'],correct:0,exp:'Verified'}], shortQs:[],longQs:[],
    } }),
  })));
});
afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals(); });

describe('Full Test source-based learner screen', () => {
 it('offers only current chapter IDs, submits exact selected source scope, and labels the practice paper accurately', async () => {
   render(<FullTestSetup subjects={[{id:'subject-math',name:'Maths'}]} chaptersBySubject={{'subject-math':[{id:'new-chapter',name:'Current textbook chapter'}]}} defaultBoard="BISE_LHR" defaultGrade="GRADE_12" userTier="FREE" />);
   expect(screen.getByRole('button',{name:/Practice Preset/})).toBeInTheDocument();
   fireEvent.change(screen.getAllByRole('combobox')[0]!,{target:{value:'subject-math'}});
   fireEvent.change(screen.getAllByRole('combobox')[3]!,{target:{value:'new-chapter'}});
   expect(screen.queryByRole('textbox')).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Generate Test'}));
   await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/ai/full-test', expect.objectContaining({method:'POST'})));
   const request = vi.mocked(fetch).mock.calls.find(c=>c[0]==='/api/ai/full-test')!;
   expect(JSON.parse(String(request[1]!.body))).toMatchObject({subjectId:'subject-math',chapterId:'new-chapter',mcqCount:20,shortCount:8,longCount:4});
 });
 it('allows a small numerical custom count, without folding it into Long',async()=>{
   render(<FullTestSetup subjects={[{id:'subject-math',name:'Maths'}]} chaptersBySubject={{'subject-math':[{id:'new-chapter',name:'Current textbook chapter'}]}} defaultBoard="BISE_LHR" defaultGrade="GRADE_12" userTier="FREE" />);
   fireEvent.change(screen.getAllByRole('combobox')[0]!,{target:{value:'subject-math'}});
   fireEvent.click(screen.getByRole('button',{name:/Custom/}));
   fireEvent.change(screen.getByRole('spinbutton',{name:'Numericals'}),{target:{value:2}});
   fireEvent.click(screen.getByRole('button',{name:'Generate Test'}));
   await waitFor(()=>expect(fetch).toHaveBeenCalledWith('/api/ai/full-test',expect.objectContaining({method:'POST'})));
   const request=vi.mocked(fetch).mock.calls.find(c=>c[0]==='/api/ai/full-test')!;
   expect(JSON.parse(String(request[1]!.body))).toMatchObject({numericalCount:2,longCount:2});
 });
});
