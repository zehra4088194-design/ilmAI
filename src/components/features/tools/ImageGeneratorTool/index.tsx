'use client';

import { useState } from 'react';
import { Download, ImagePlus, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { BrandLoader } from '@/components/ui/BrandLoader';

const EXAMPLE_PROMPTS = [
  'A beautiful cat wearing a crown',
  'A futuristic city with flying cars',
  'Labeled water cycle diagram, textbook style',
  'Colorful mind map of photosynthesis',
];

type Status = 'idle' | 'loading' | 'loaded' | 'error';

export function ImageGeneratorTool() {
  const [prompt, setPrompt] = useState('');
  const [image, setImage] = useState<{ src: string; extension: string } | null>(null);
  const [imagePrompt, setImagePrompt] = useState('');
  const [status, setStatus] = useState<Status>('idle');

  async function generate(nextPrompt?: string) {
    const trimmed = (nextPrompt ?? prompt).trim();
    if (trimmed.length < 3) {
      toast.error('Describe the image you want in a few words first.');
      return;
    }
    setPrompt(trimmed);
    setImagePrompt(trimmed);
    setStatus('loading');

    try {
      const res = await fetch('/api/image/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // A fresh seed on every request lets the same prompt be re-rolled instead of
        // repeating the previous picture.
        body: JSON.stringify({ prompt: trimmed, seed: Math.floor(Math.random() * 1_000_000) }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || payload?.status !== 'success' || !payload?.data?.image) {
        throw new Error(payload?.error || 'The image could not be generated.');
      }
      const mimeType = String(payload.data.mimeType || 'image/jpeg');
      setImage({
        src: `data:${mimeType};base64,${payload.data.image}`,
        extension: mimeType.includes('png') ? 'png' : 'jpg',
      });
      setStatus('loaded');
    } catch (error) {
      setImage(null);
      setStatus('error');
      toast.error(error instanceof Error ? error.message : 'The image could not be generated.');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ImagePlus className="h-4 w-4 text-violet-400" />
            Describe your image
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Prompt
            </label>
            <Textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') generate();
              }}
              placeholder="A beautiful cat wearing a crown..."
              className="min-h-32 resize-none"
            />
          </div>

          <Button variant="gradient" className="w-full" onClick={() => generate()} disabled={status === 'loading'}>
            <Sparkles className="h-4 w-4" />
            {status === 'loading' ? 'Generating...' : 'Generate image'}
          </Button>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Try an example</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => generate(example)}
                  disabled={status === 'loading'}
                  className="bg-muted/50 hover:bg-muted rounded-full border px-3 py-1.5 text-xs transition-colors disabled:opacity-50"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-5 text-amber-700 dark:text-amber-300">
            Images come back square, and each one spends from your daily AI credit allowance. Generated art is a visual
            aid — double-check anything you use in an assignment.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <Badge variant="secondary" className="mb-2">
              AI Tool
            </Badge>
            <CardTitle className="text-base">Generated Image</CardTitle>
          </div>
          {status === 'loaded' && image && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => generate()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </Button>
              <Button size="sm" asChild>
                <a href={image.src} download={`ilm-image-${Date.now()}.${image.extension}`}>
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          <div className="border-muted/20 bg-muted/20 relative flex min-h-80 items-center justify-center overflow-hidden rounded-xl border">
            {image && status === 'loaded' && (
              // eslint-disable-next-line @next/next/no-img-element -- generated on demand, served as an inline data URL
              <img src={image.src} alt={imagePrompt} className="max-h-[70vh] w-full object-contain" />
            )}

            {status === 'idle' && (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <ImagePlus className="mb-4 h-10 w-10 text-violet-400" />
                <h2 className="font-semibold">Your image will appear here</h2>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  Describe anything — a scene, a diagram, a cover page — and Flux will paint it for you.
                </p>
              </div>
            )}

            {status === 'loading' && (
              <BrandLoader label="Painting your image... this usually takes a few seconds." className="min-h-80 p-8" />
            )}

            {status === 'error' && (
              <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                <TriangleAlert className="h-10 w-10 text-amber-400" />
                <h2 className="font-semibold">The image could not be generated</h2>
                <p className="max-w-md text-sm text-muted-foreground">
                  The image service may be busy or its daily quota may be used up. Try again in a moment.
                </p>
                <Button variant="outline" size="sm" onClick={() => generate()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
