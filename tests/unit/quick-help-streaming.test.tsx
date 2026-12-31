import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SideChatWidget } from '@/components/features/ai-selector/SideChatWidget';
import { readQuickHelpReply, QUICK_HELP_DISPLAY_INTERVAL_MS } from '@/components/features/ai/QuickHelpAnswer/stream-reply';

const { renderRich, upsert, loaded } = vi.hoisted(() => ({
  renderRich: vi.fn(), upsert: vi.fn().mockResolvedValue({ error: null }),
  loaded: { id: 'old-conversation', messages: Array.from({ length: 6 }, (_, index) => ({
    id: `old-${index}`, role: 'assistant', content: `Earlier answer ${index}\n\n$x^2$`,
  })) },
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));
vi.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: {id:'test-teacher', role:'teacher', subscriptionTier:'FREE'} }) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ from: () => ({
  select: () => { const query = { eq: () => query, order: () => query, limit: () => query, maybeSingle: async () => ({ data:loaded,error:null }) }; return query; }, upsert,
}) }) }));
vi.mock('@/components/features/ai-selector/AIProviderSelector', () => ({ AIProviderSelector: () => null }));
vi.mock('@/components/features/ocr/ScanUpload', () => ({ ScanUpload: () => null }));
vi.mock('@/components/features/ai/AiAnswerRenderer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/features/ai/AiAnswerRenderer')>();
  return { ...actual, AiAnswerRenderer: (props: Parameters<typeof actual.AiAnswerRenderer>[0]) => {
    renderRich(props.content); return <actual.AiAnswerRenderer {...props} />;
  }};
});

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
const encoder = new TextEncoder();
const makeStream = () => {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({ start(c) { controller=c; } });
  return { stream, controller };
};
const settle = async () => { for(let i=0;i<10;i++) await Promise.resolve(); };

describe('Quick Help reply backpressure', () => {
  it('preserves split UTF-8 and coalesces hundreds of chunks into bounded display updates', async () => {
    vi.useFakeTimers();
    const {stream,controller}=makeStream();
    const display=vi.fn(); const result=readQuickHelpReply(stream.getReader(),display);
    controller.enqueue(encoder.encode('Start ')); await settle();
    expect(display).toHaveBeenCalledWith('Start ');
    const body='اردو 😀'.repeat(80); const bytes=encoder.encode(body);
    for(const byte of bytes) controller.enqueue(Uint8Array.of(byte));
    await vi.advanceTimersByTimeAsync(QUICK_HELP_DISPLAY_INTERVAL_MS);
    expect(display).toHaveBeenCalledTimes(2);
    expect(display).toHaveBeenLastCalledWith('Start '+body);
    controller.enqueue(encoder.encode(' last')); controller.close();
    expect(await result).toBe('Start '+body+' last');
    await vi.runAllTimersAsync(); expect(display).toHaveBeenCalledTimes(2);
    expect(stream.locked).toBe(false);
  });
  it('cancels scheduled updates after a failed stream', async () => {
    vi.useFakeTimers();
    const {stream,controller}=makeStream(); const display=vi.fn();
    const result=readQuickHelpReply(stream.getReader(),display);
    const rejection=expect(result).rejects.toThrow('offline');
    controller.enqueue(encoder.encode('first')); await settle();
    controller.enqueue(encoder.encode(' second')); await settle();
    controller.error(new Error('offline'));
    await rejection; await vi.runAllTimersAsync();
    expect(display).toHaveBeenCalledTimes(1); expect(stream.locked).toBe(false);
  });
  it('renders the streaming text cheaply, keeps saved answers stable and restores formatting on completion', async () => {
    const {stream,controller}=makeStream();
    const fetchMock=vi.fn().mockResolvedValue(new Response(stream,{headers:{'Content-Type':'text/plain; charset=utf-8'}}));
    vi.stubGlobal('fetch',fetchMock);
    const pageScroll=vi.fn(); Object.defineProperty(Element.prototype,'scrollIntoView',{configurable:true,value:pageScroll});
    const view=render(<SideChatWidget />);
    fireEvent.click(screen.getByRole('button',{name:'Open quick help chat'}));
    await screen.findByText('Earlier answer 5');
    expect(renderRich).toHaveBeenCalledTimes(6);
    const input=screen.getByPlaceholderText('Type a quick question...');
    fireEvent.change(input,{target:{value:'Explain physics'}}); fireEvent.keyDown(input,{key:'Enter'});
    await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(1));
    const response='اردو جواب\n\n**Explanation**\n\n```html\n<div>Hello</div>\n```\n\n$x^2$';
    await act(async()=>{controller.enqueue(encoder.encode('اردو جواب')); await settle();});
    expect(view.container.querySelector('[data-quick-help-streaming] .quick-help-urdu')).toBeInTheDocument();
    expect(renderRich).toHaveBeenCalledTimes(6);
    // Reading earlier messages must not be interrupted by incoming tokens.
    const panel = view.container.querySelector('[data-quick-help-streaming]')!.closest('.overflow-y-auto') as HTMLDivElement;
    Object.defineProperties(panel,{scrollHeight:{configurable:true,value:1000},clientHeight:{configurable:true,value:300}});
    panel.scrollTop=100; fireEvent.scroll(panel);
    // Simulate a long burst arriving in separate small network chunks.
    const rest=response.slice('اردو جواب'.length);
    await act(async()=>{for(const byte of encoder.encode(rest)) controller.enqueue(Uint8Array.of(byte)); await new Promise(r=>setTimeout(r,100));});
    expect(view.container.querySelector('[data-quick-help-streaming]')?.textContent).toBe(response);
    expect(renderRich).toHaveBeenCalledTimes(6);
    expect(panel.scrollTop).toBe(100);
    expect(screen.queryByRole('button',{name:'Copy code or text'})).toBeNull();
    await act(async()=>{controller.close(); await settle();});
    await screen.findByRole('button',{name:'Copy code or text'});
    expect(screen.getByRole('button',{name:'Preview HTML'})).toBeInTheDocument();
    expect(panel.scrollTop).toBe(100);
    expect(screen.getByText('Explanation').tagName).toBe('STRONG');
    expect(view.container.querySelector('[data-quick-help-streaming]')).toBeNull();
    expect(renderRich).toHaveBeenCalledTimes(7);
    expect(renderRich).toHaveBeenLastCalledWith(response);
    expect(upsert).toHaveBeenLastCalledWith(expect.objectContaining({messages:expect.arrayContaining([expect.objectContaining({role:'assistant',content:response})])}),{onConflict:'id'});
    expect(pageScroll).not.toHaveBeenCalled();
    expect(input).not.toBeDisabled();
  });
});
