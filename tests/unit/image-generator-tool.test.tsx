import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { ImageGeneratorTool } from '@/components/features/tools/ImageGeneratorTool';
import { toast } from 'sonner';

const PROMPT_FIELD = () => screen.getByPlaceholderText('A beautiful cat wearing a crown...');

function respondWith(payload: unknown, ok = true) {
  return vi.fn().mockResolvedValue({ ok, json: async () => payload });
}

describe('ImageGeneratorTool', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the idle placeholder before any generation', () => {
    render(<ImageGeneratorTool />);
    expect(screen.getByText('Your image will appear here')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('rejects a too-short prompt without calling the API', () => {
    const fetchMock = respondWith({});
    vi.stubGlobal('fetch', fetchMock);

    render(<ImageGeneratorTool />);
    fireEvent.change(PROMPT_FIELD(), { target: { value: 'ab' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate image/i }));

    expect(toast.error).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts the prompt to the gateway route and renders the returned image', async () => {
    const fetchMock = respondWith({
      status: 'success',
      data: { image: 'aW1hZ2U=', mimeType: 'image/jpeg', model: '@cf/black-forest-labs/flux-1-schnell' },
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<ImageGeneratorTool />);
    fireEvent.change(PROMPT_FIELD(), { target: { value: 'A beautiful cat wearing a crown' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate image/i }));

    expect(screen.getByText(/Painting your image/i)).toBeInTheDocument();

    const img = await screen.findByRole('img');
    expect(img).toHaveAttribute('src', 'data:image/jpeg;base64,aW1hZ2U=');
    expect(img).toHaveAttribute('alt', 'A beautiful cat wearing a crown');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toEqual('/api/image/generate');
    const sent = JSON.parse(String(init.body));
    expect(sent.prompt).toEqual('A beautiful cat wearing a crown');
    expect(sent.seed).toEqual(expect.any(Number));
  });

  it('offers regenerate and a download link for the generated image', async () => {
    vi.stubGlobal(
      'fetch',
      respondWith({ status: 'success', data: { image: 'aW1hZ2U=', mimeType: 'image/jpeg' } })
    );

    render(<ImageGeneratorTool />);
    fireEvent.change(PROMPT_FIELD(), { target: { value: 'water cycle diagram' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate image/i }));
    await screen.findByRole('img');

    const download = screen.getByRole('link', { name: /Download/i });
    expect(download).toHaveAttribute('href', 'data:image/jpeg;base64,aW1hZ2U=');
    expect(download.getAttribute('download')).toMatch(/^ilm-image-\d+\.jpg$/);
    expect(screen.getByRole('button', { name: /Regenerate/i })).toBeInTheDocument();
  });

  it('shows the retry state and the server message when generation fails', async () => {
    vi.stubGlobal('fetch', respondWith({ status: 'error', error: 'The image service is unavailable right now.' }, false));

    render(<ImageGeneratorTool />);
    fireEvent.change(PROMPT_FIELD(), { target: { value: 'A futuristic city with flying cars' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate image/i }));

    expect(await screen.findByText('The image could not be generated')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
    expect(toast.error).toHaveBeenCalledWith('The image service is unavailable right now.');
  });
});
