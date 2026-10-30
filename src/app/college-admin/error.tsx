'use client';

import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function CollegeAdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="border-border bg-card rounded-xl border px-5 py-10 text-center">
      <span className="bg-destructive/10 text-destructive mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-lg">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <h2 className="text-base font-semibold">This page could not load</h2>
      <p className="text-muted-foreground mx-auto mt-1.5 max-w-md text-sm">
        The college administration query failed. Your data was not changed. Try again, or contact support if the
        problem continues.
      </p>
      {process.env.NODE_ENV === 'development' && (
        <p className="text-destructive mx-auto mt-3 max-w-lg break-words text-xs">{error.message}</p>
      )}
      <Button type="button" onClick={reset} className="mt-5">
        Try again
      </Button>
    </div>
  );
}
