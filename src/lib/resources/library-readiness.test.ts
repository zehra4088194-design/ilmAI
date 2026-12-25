// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({
  from: vi.fn(), select: vi.fn(), eq: vi.fn(), in: vi.fn(), or: vi.fn(), service: vi.fn(),
}));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: calls.service }));
import { readSavedLibraryQuestionReadyIds, summarizeLibraryReadiness } from './library-readiness';

beforeEach(() => {
  vi.resetAllMocks();
  const q = { select: calls.select, eq: calls.eq, in: calls.in, or: calls.or };
  calls.service.mockReturnValue({ from: calls.from });
  calls.from.mockReturnValue(q);
  calls.select.mockReturnValue(q);
  calls.eq.mockReturnValue(q);
  calls.in.mockReturnValue(q);
});

describe('Library saved-question readiness metadata', () => {
  it('distinguishes a ready saved bank from companion text and never selects raw answers', async () => {
    const visible = [
      {id:'unit2',has_context_text:false},
      {id:'companion-only',has_context_text:true},
      {id:'unfinished',has_context_text:false},
    ];
    calls.or.mockResolvedValue({data:[{resource_id:'unit2',status:'ready'},{resource_id:'unrelated',status:'ready'},{resource_id:'unfinished',status:'processing'}],error:null});
    const ready = await readSavedLibraryQuestionReadyIds(visible);
    expect(ready).toEqual(new Set(['unit2']));
    expect(summarizeLibraryReadiness([visible[0]!], ready)).toEqual({companionTextCount:0,savedQuestionsReadyCount:1});
    expect(summarizeLibraryReadiness([visible[1]!], ready)).toEqual({companionTextCount:1,savedQuestionsReadyCount:0});
    expect(calls.from).toHaveBeenCalledWith('resource_mcq_sets');
    expect(calls.select).toHaveBeenCalledWith('resource_id,status');
    expect(calls.eq.mock.calls).toEqual([['resource_kind','library'],['status','ready']]);
    expect(calls.in).toHaveBeenCalledWith('resource_id',['unit2','companion-only','unfinished']);
    // Empty ready rows do not match; the server tests for a first actual array entry.
    expect(calls.or).toHaveBeenCalledWith('questions->>0.not.is.null,short_questions->>0.not.is.null,long_questions->>0.not.is.null,extended_questions->NUMERICAL->>0.not.is.null,extended_questions->numerical->>0.not.is.null');
  });
  it('reports unknown, not zero, when readiness lookup is unavailable', async () => {
    const visible = [{id:'unit2',has_context_text:false}];
    calls.or.mockResolvedValue({data:null,error:{message:'unavailable'}});
    const ready = await readSavedLibraryQuestionReadyIds(visible);
    expect(ready).toBeNull();
    expect(summarizeLibraryReadiness(visible,ready)).toEqual({companionTextCount:0,savedQuestionsReadyCount:null});
    calls.or.mockResolvedValue({data:[],error:null});
    expect(summarizeLibraryReadiness(visible,await readSavedLibraryQuestionReadyIds(visible))).toEqual({companionTextCount:0,savedQuestionsReadyCount:0});
  });
  it('limits queries to unique visible IDs in bounded batches, without partial counts on errors', async () => {
    const visible=Array.from({length:101},(_,i)=>({id:`visible-${i}`}));
    let batch=0;
    calls.or.mockImplementation(async()=>++batch===1?{data:[{resource_id:'visible-0',status:'ready'}],error:null}:{data:null,error:{message:'unavailable'}});
    expect(await readSavedLibraryQuestionReadyIds([...visible,visible[0]!])).toBeNull();
    expect(calls.in).toHaveBeenCalledTimes(2);
    expect(calls.in.mock.calls[0]?.[1]).toHaveLength(100);
    expect(calls.in.mock.calls[1]?.[1]).toEqual(['visible-100']);
  });
  it('does not query unrelated records when no resources are visible or the service is unavailable',async()=>{
    expect(await readSavedLibraryQuestionReadyIds([])).toEqual(new Set());
    expect(calls.service).not.toHaveBeenCalled();
    calls.service.mockImplementation(()=>{throw Error('unavailable');});
    expect(await readSavedLibraryQuestionReadyIds([{id:'unit2'}])).toBeNull();
  });
});
