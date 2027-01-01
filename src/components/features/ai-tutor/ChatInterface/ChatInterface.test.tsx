import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from './index';
import { useChatStore } from '@/store/chat.store';

const io = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), rich: vi.fn(), query: vi.fn() }));
vi.mock('@/lib/ai/tutor-conversations', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/ai/tutor-conversations')>(),
  loadTutorConversations: io.load, saveTutorConversation: io.save,
}));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({
  from: () => ({ select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [] }) }) }) })
}) }));
vi.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'owner', subscriptionTier: 'FREE' } }) }));
vi.mock('@/components/features/ai-tutor/ConversationSidebar', () => ({ ConversationSidebar: () => null }));
vi.mock('@/components/features/ai-tutor/MotivationCarousel', () => ({ MotivationCarousel: () => null }));
vi.mock('@/components/features/ai-selector/AIProviderSelector', () => ({ AIProviderSelector: () => null }));
vi.mock('@/components/features/teacher/TeacherIdentityCard', () => ({ TeacherIdentityCard: () => null }));
vi.mock('@/components/features/ai/AiAnswerRenderer', () => ({
  AiAnswerRenderer: ({content}: {content:string}) => {
    io.rich(content);
    return <div data-testid="formatted-answer">{content}</div>;
  }
}));
vi.mock('@/components/features/ai-tutor/ChatInput', () => ({
  ChatInput: ({onSend, disabled}: {onSend: (text:string)=>void; disabled:boolean}) =>
    <button disabled={disabled} onClick={() => onSend('Explain my chemistry question')}>Send</button>,
}));
vi.mock('@/components/features/ai-tutor/SubjectPicker', () => ({ SubjectPicker: () => null }));
vi.mock('@/components/features/ai-tutor/SuggestionChips', () => ({ SuggestionChips: () => null }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

beforeEach(() => {
  useChatStore.getState().clearAll();
  useChatStore.getState().setStreaming(false);
  io.load.mockResolvedValue([]);
  io.save.mockClear();
  io.save.mockResolvedValue(undefined);
  io.rich.mockClear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('AI Tutor stream and persistence', () => {
  it('renders text only while chunks arrive, preserves split Unicode, and saves the finished formatted answer', async () => {
    const usage=vi.fn();window.addEventListener('ilm-ai-credits-changed',usage,{once:true});
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({start(c) { controller=c; }});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body,{headers:{'content-type':'text/plain; charset=utf-8'}})));
    const writeSpy=vi.spyOn(Storage.prototype,'setItem');
    render(<ChatInterface />);
    const send = screen.getByRole('button',{name:'Send'});
    await waitFor(()=>expect(send).toBeEnabled());
    fireEvent.click(send);
    await waitFor(()=>expect(io.save).toHaveBeenCalledTimes(1));
    expect(io.save.mock.calls[0][0].messages[0].content).toBe('Explain my chemistry question');
    const bytes = new TextEncoder().encode('Chemistry 🧪 and Urdu جواب');
    const split = bytes.indexOf(240)+2;
    await act(async()=>controller.enqueue(bytes.slice(0,split)));
    await waitFor(()=>expect(screen.getByText('Chemistry')).toBeVisible());
    expect(io.rich).not.toHaveBeenCalled();
    const previousWrites=writeSpy.mock.calls.length;
    await act(async()=>controller.enqueue(bytes.slice(split)));
    expect(writeSpy).toHaveBeenCalledTimes(previousWrites);
    expect(io.rich).not.toHaveBeenCalled();
    expect(usage).not.toHaveBeenCalled();
    await act(async()=>controller.close());
    await waitFor(()=>expect(screen.getByTestId('formatted-answer')).toHaveTextContent('Chemistry 🧪 and Urdu جواب'));
    expect(io.save).toHaveBeenCalledTimes(2);
    expect(io.save.mock.calls[1][0].id).toBe(io.save.mock.calls[0][0].id);
    expect(io.save.mock.calls[1][0].messages.at(-1).content).toBe('Chemistry 🧪 and Urdu جواب');
    expect(io.rich).toHaveBeenCalledTimes(1);
    expect(usage).toHaveBeenCalledTimes(1);
    writeSpy.mockRestore();
  });
  it('does not refresh usage for a failed stream',async()=>{
    const usage=vi.fn();window.addEventListener('ilm-ai-credits-changed',usage);
    try{
      vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({error:'Unavailable'}),{status:503,headers:{'content-type':'application/json'}})));
      render(<ChatInterface/>);const send=screen.getByRole('button',{name:'Send'});await waitFor(()=>expect(send).toBeEnabled());fireEvent.click(send);
      await waitFor(()=>expect(io.save).toHaveBeenCalledTimes(2));expect(usage).not.toHaveBeenCalled();
    }finally{window.removeEventListener('ilm-ai-credits-changed',usage);}
  });
});
