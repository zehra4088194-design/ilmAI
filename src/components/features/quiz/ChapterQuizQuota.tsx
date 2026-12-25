'use client';

import { useEffect, useRef, useState } from 'react';
import { nanoid } from 'nanoid';

type ChapterQuizQuota = { limit: number; remaining: number; reset: number };

function validQuota(value: any): value is ChapterQuizQuota {
  return value && [value.limit, value.remaining, value.reset].every(Number.isFinite);
}

export function useChapterQuizQuota(enabled: boolean) {
  const [quota, setQuota] = useState<ChapterQuizQuota | null>(null);
  useEffect(() => {
    if (!enabled) return;
    setQuota(null);
    let alive = true;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch('/api/ai/generate-quiz', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) return;
        const json = await response.json();
        if (alive && validQuota(json.data)) setQuota(json.data);
      } catch {
        // The request endpoint is authoritative if the status lookup fails.
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    return () => {
      alive = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [enabled]);
  return {
    quota,
    exhausted: quota?.remaining === 0 && quota.reset > Date.now(),
    noteResponse: (value: unknown) => {
      if (validQuota(value)) setQuota(value);
    },
  };
}

/** Reuse the same attempt ID after transport/5xx failure, but not after a real new test. */
export function useChapterQuizRequest() {
  const pending = useRef<{ signature: string; requestId: string } | null>(null);
  async function submit(payload: Record<string, unknown>) {
    const signature = JSON.stringify(payload);
    if (!pending.current || pending.current.signature !== signature) {
      pending.current = { signature, requestId: nanoid() };
    }
    const response = await fetch('/api/ai/generate-quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, requestId: pending.current.requestId }),
    });
    const json = await response.json();
    if (!response.ok && response.status < 500) pending.current = null;
    return { response, json };
  }
  return { submit, hasPending: pending.current !== null, finish: () => { pending.current = null; } };
}

export function ChapterQuizQuotaNotice({ quota }: { quota: ChapterQuizQuota | null }) {
  return (
    <div className="border-border bg-muted/20 mb-2 rounded-lg border p-2.5 text-xs" aria-live="polite">
      <p className="font-medium">
        {quota ? quota.limit < 0 ? 'Unlimited daily chapter tests' : `${quota.remaining} of ${quota.limit} chapter tests left today` : 'Daily chapter test allowance applies'}
      </p>
      <p className="text-muted-foreground mt-1">Saved-question tests use your plan’s daily test allowance, not shared AI credits. AI grading is separate.</p>
      {quota && quota.remaining === 0 && quota.reset > Date.now() && (
        <p className="mt-1 font-medium text-amber-500">Resets {new Date(quota.reset).toLocaleString()}.</p>
      )}
    </div>
  );
}
