'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Entry point for https://<study>/checkout?plan=<wallet plan id> (linked from the ilmai.online pricing page).
 * The server page has already made sure the visitor is logged in. We create the Paddle transaction for that plan
 * (price and credits come from the admin-controlled wallet plan, never from the URL) and move on to the Paddle checkout.
 */
export function PlanCheckoutStarter({ planId }: { planId: string }) {
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const response = await fetch('/api/payments/create-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ planId }),
        });
        const json = (await response.json().catch(() => ({}))) as { url?: string; error?: string; status?: string };
        if (response.ok && json.url) {
          window.location.assign(json.url);
          return;
        }
        setError(json.error || 'The checkout could not be started. Please try again.');
      } catch {
        setError('Network problem while starting checkout. Please try again.');
      }
    })();
  }, [planId]);

  if (error) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <AlertCircle className="h-8 w-8 text-red-500" />
        <p className="text-sm text-muted-foreground">{error}</p>
        <Button asChild variant="outline">
          <Link href="/subscription">Go to plans</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> Preparing your secure checkout...
    </div>
  );
}
