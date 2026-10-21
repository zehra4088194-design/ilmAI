'use client';
import { useEffect, useState, useRef } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface QuizTimerProps {
  duration?: number; // seconds
  isPaused: boolean; // pause once the user has answered
  onExpire: () => void;
  resetKey: string | number; // changes every question -> timer restarts
}

/** 10-second per-question countdown. Stops once answered, auto-advances on expiry. */
export function QuizTimer({ duration = 10, isPaused, onExpire, resetKey }: QuizTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(duration);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  // One timer per question: changing resetKey (auto-advance OR manual navigation)
  // tears this effect down and clears the interval, so a stale expiry can never
  // advance a second question — the previous per-second-timeout version could
  // re-fire onExpire with a stale secondsLeft=0 closure right after a reset.
  useEffect(() => {
    setSecondsLeft(duration);
    if (isPaused) return;
    const deadline = Date.now() + duration * 1000;
    let fired = false;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0 && !fired) {
        fired = true;
        clearInterval(id);
        onExpireRef.current();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [resetKey, isPaused, duration]);

  const isUrgent = secondsLeft <= 3 && !isPaused;

  return (
    <span
      className={cn(
        'flex items-center gap-1 font-medium transition-colors',
        isUrgent ? 'text-red-500' : 'text-muted-foreground'
      )}
    >
      <Clock className="h-3.5 w-3.5" />
      {isPaused ? '✓' : `${secondsLeft}s`}
    </span>
  );
}
