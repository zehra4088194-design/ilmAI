import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ notify: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: mocks.notify, success: vi.fn() } }));
vi.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/features/ai-selector/AIProviderSelector', () => ({ AIProviderSelector: () => null }));
vi.mock('@/components/features/ocr/ScanUpload', () => ({ ScanUpload: () => null }));
vi.mock('@/components/features/ai/AiAnswerRenderer', () => ({ AiAnswerRenderer: () => null }));
import { FullTestSetup } from './index';

beforeEach(() => {
  mocks.notify.mockReset();
  sessionStorage.clear();
  sessionStorage.setItem('ilm-ai-resource-test', JSON.stringify({ paper: {
    title: 'Scanned Page Test', totalMarks: 3, timeAllowed: 15,
    mcqs: [{ q: 'Unit of force?', opts: ['N', 'J', 'm', 'Pa'], correct: 0, exp: 'Newtons.' }],
    shortQs: [{ q: 'Define force.', marks: 2, keyPoints: ['A push or pull.'] }], longQs: [],
  }}));
});
afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals(); });

async function submit() {
  render(<FullTestSetup subjects={[]} defaultBoard="BISE_LHR" defaultGrade="GRADE_12" userTier="PRO" />);
  await screen.findByText('Scanned Page Test', { selector: 'h2' });
  fireEvent.click(screen.getAllByRole('radio')[0]!);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'A push or pull' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'Submit Test' })[0]!);
}

describe('scanned full-test submit', () => {
  it('preserves entered answers and gives a safe HTTP diagnostic if the upstream response is HTML', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>blocked private proxy details</html>', { status: 502 })));
    await submit();
    await waitFor(() => expect(mocks.notify).toHaveBeenCalledWith(expect.stringContaining('HTTP 502')));
    await screen.findByRole('textbox');
    expect(screen.getByRole('textbox')).toHaveValue('A push or pull');
    expect(screen.getAllByRole('radio')[0]).toBeChecked();
    expect(mocks.notify.mock.calls[0]?.[0]).not.toContain('private proxy details');
  });
  it('rejects an incomplete success rather than inventing a zero score', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ status: 'success', data: { written: [], mcqExplanations: [] } }), { status: 200 })));
    await submit();
    await waitFor(() => expect(mocks.notify).toHaveBeenCalledWith(expect.stringContaining('incomplete result')));
    await screen.findByRole('textbox');
    expect(screen.getByRole('textbox')).toHaveValue('A push or pull');
  });
  it('submits the generated-paper answers and displays an actual validated score', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_url, opts) => {
      const payload = JSON.parse(String(opts.body));
      expect(payload.mcqs[0].userAns).toBe(0);
      const id = payload.questions[0].id;
      expect(payload.answers[id]).toBe('A push or pull');
      return new Response(JSON.stringify({ status: 'success', data: {
        written: [{ id, score: 2, grade: 'correct', feedback: 'Correct definition.' }],
        mcqExplanations: [{ index: 0, explanation: 'Force is measured in newtons.' }],
      } }), { status: 200 });
    }));
    await submit();
    expect(await screen.findByText('100%')).toBeInTheDocument();
    expect(mocks.notify).not.toHaveBeenCalled();
  });
});
