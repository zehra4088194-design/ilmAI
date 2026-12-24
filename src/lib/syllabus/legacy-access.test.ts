import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only',()=>({}));
const { createServiceClient, maybeSingle, eq, select, from }=vi.hoisted(()=>{
  const maybeSingle=vi.fn();
  const eq=vi.fn(()=>({maybeSingle}));
  const select=vi.fn(()=>({eq}));
  const from=vi.fn(()=>({select}));
  return { createServiceClient:vi.fn(()=>({from})), maybeSingle,eq,select,from };
});
vi.mock('@/lib/supabase/service',()=>({createServiceClient}));
import { legacyQuestionAccessAllowed } from './legacy-access';
describe('legacy access switch in Smart Syllabus mode',()=>{
  afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
  it('reads exactly the admin switch and permits legacy-only paths when it is on',async()=>{
    vi.stubEnv('SMART_SYLLABUS_ENABLED','true');
    maybeSingle.mockResolvedValueOnce({data:{enabled:true},error:null});
    expect(await legacyQuestionAccessAllowed()).toBe(true);
    expect(from).toHaveBeenCalledWith('legacy_question_access');
    expect(select).toHaveBeenCalledWith('enabled');
    expect(eq).toHaveBeenCalledWith('id',true);
  });
  it('fails closed on disabled, missing, or unavailable state',async()=>{
    vi.stubEnv('SMART_SYLLABUS_ENABLED','true');
    maybeSingle.mockResolvedValueOnce({data:{enabled:false},error:null})
      .mockResolvedValueOnce({data:null,error:null})
      .mockResolvedValueOnce({data:{enabled:true},error:{message:'failed'}})
      .mockRejectedValueOnce(new Error('unavailable'));
    for(let i=0;i<4;i++)expect(await legacyQuestionAccessAllowed()).toBe(false);
  });
  it('does not require the new admin switch on a legacy-only deployment',async()=>{
    vi.stubEnv('SMART_SYLLABUS_ENABLED','false');
    expect(await legacyQuestionAccessAllowed()).toBe(true);
    expect(createServiceClient).not.toHaveBeenCalled();
  });
});
