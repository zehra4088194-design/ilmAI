'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PartyPopper, RotateCcw, Sparkles, Star, Trophy, Volume2 } from 'lucide-react';
import { KIDS_NAV } from './kidsNav';
import { matchesKidsQuery, useKidsSearch } from './KidsShell';
import { KidsPanel } from './kidsUI';
import { TodaysLearningStrip, type KidsMissionStep } from './TodaysLearningStrip';
import { LetterMatchGame } from '@/components/features/school-erp/kids-zone/LetterMatchGame';
import { logKidsActivity } from '@/lib/kids/logActivity';
import { isSpeechAvailable, speakWord } from '@/lib/kids/speak';

export interface KidsLessonProgress {
  count: number;
  target: number;
  doneToday: boolean;
}

/** The four themed lesson cards, in sidebar order. */
const THEME_LESSONS = [
  { navKey: 'english', blurb: 'Letters, spelling and word matching.' },
  { navKey: 'maths', blurb: 'Count, compare and add with quick games.' },
  { navKey: 'urdu', blurb: 'حروف، گنتی اور الفاظ — letters and words.' },
  { navKey: 'quran', blurb: 'Your morning class and todayʼs practice.' },
] as const;

/**
 * Demo word list shipped inside the app — nothing about the child, nothing fetched. One word per
 * calendar day, so the panel changes on its own without a table or a job.
 */
const WORDS_OF_DAY = [
  { word: 'curious', say: 'KYUR-ee-us', meaning: 'Wanting to find out about something.', emoji: '🔍' },
  { word: 'brave', say: 'BRAYV', meaning: 'Not scared even when something is hard.', emoji: '🦁' },
  { word: 'galaxy', say: 'GAL-ak-see', meaning: 'A huge family of stars in space.', emoji: '🌌' },
  { word: 'gentle', say: 'JEN-tul', meaning: 'Soft and kind with people and things.', emoji: '🕊️' },
  { word: 'harvest', say: 'HAR-vist', meaning: 'Picking ripe food from the farm.', emoji: '🌾' },
  { word: 'journey', say: 'JUR-nee', meaning: 'A long trip from one place to another.', emoji: '🗺️' },
  { word: 'kindness', say: 'KIND-ness', meaning: 'Being nice and helpful to others.', emoji: '💛' },
  { word: 'library', say: 'LY-bre-rar-ee', meaning: 'A place full of books you can borrow.', emoji: '📚' },
  { word: 'mountain', say: 'MOWN-tin', meaning: 'A very tall hill with a pointy top.', emoji: '⛰️' },
  { word: 'rainbow', say: 'RAYN-boh', meaning: 'Seven colours in the sky after rain.', emoji: '🌈' },
  { word: 'treasure', say: 'TREZH-ur', meaning: 'A store of gold, jewels or something precious.', emoji: '💎' },
  { word: 'whisper', say: 'WIS-per', meaning: 'To speak very softly and quietly.', emoji: '🤫' },
] as const;

const COLORS = [
  { name: 'red', hex: '#E5484D' },
  { name: 'blue', hex: '#2F7CF6' },
  { name: 'green', hex: '#0C8A5F' },
  { name: 'yellow', hex: '#F5B301' },
  { name: 'pink', hex: '#D63373' },
  { name: 'purple', hex: '#6B3FD8' },
  { name: 'orange', hex: '#E8590C' },
  { name: 'sky', hex: '#0B8FA8' },
] as const;

/** Adventure stars are kept on this device only — see the reset control below. */
const ADVENTURE_KEY = 'ilm-ai-kids-adventure-v1';
const ADVENTURE_ROUNDS = 5;

type AdventureSave = { stars: number; adventures: number };

function shuffled<T>(items: readonly T[]): T[] {
  return items
    .map((item) => ({ item, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ item }) => item);
}

function makeRound() {
  const [answer, ...rest] = shuffled(COLORS);
  return { answer: answer!, options: shuffled([answer!, ...rest.slice(0, 3)]) };
}

function wordOfTheDay(): (typeof WORDS_OF_DAY)[number] {
  const yearStart = new Date(new Date().getFullYear(), 0, 0).getTime();
  const dayOfYear = Math.floor((Date.now() - yearStart) / 86400000);
  return WORDS_OF_DAY[dayOfYear % WORDS_OF_DAY.length]!;
}

export function KidsHomeDashboard({
  xp,
  steps,
  rewardDone,
  rewardUnlocked,
  progress,
}: {
  xp: number;
  steps: KidsMissionStep[];
  rewardDone: boolean;
  rewardUnlocked: boolean;
  progress: Record<string, KidsLessonProgress>;
}) {
  const query = useKidsSearch();
  const router = useRouter();

  const [adventure, setAdventure] = useState<AdventureSave | null>(null);
  const [word, setWord] = useState<(typeof WORDS_OF_DAY)[number] | null>(null);
  const [round, setRound] = useState<ReturnType<typeof makeRound> | null>(null);
  const [roundNumber, setRoundNumber] = useState(0);
  const [wrongPick, setWrongPick] = useState<string | null>(null);
  const [showPronunciation, setShowPronunciation] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Both read device state (storage / clock), so they load after mount to keep the server-rendered
  // markup and the first client render identical.
  useEffect(() => {
    setWord(wordOfTheDay());
    try {
      const raw = window.localStorage.getItem(ADVENTURE_KEY);
      const parsed = raw ? (JSON.parse(raw) as AdventureSave) : null;
      setAdventure({ stars: parsed?.stars || 0, adventures: parsed?.adventures || 0 });
    } catch {
      setAdventure({ stars: 0, adventures: 0 });
    }
  }, []);

  const saveAdventure = (next: AdventureSave) => {
    setAdventure(next);
    try {
      window.localStorage.setItem(ADVENTURE_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked or full — the stars still count for this visit */
    }
  };

  const startAdventure = () => {
    setRound(makeRound());
    setRoundNumber(1);
    setWrongPick(null);
  };

  const answerRound = (colour: string) => {
    if (!round) return;
    if (colour !== round.answer.name) {
      setWrongPick(colour);
      return;
    }
    setWrongPick(null);
    const stars = (adventure?.stars || 0) + 1;
    if (roundNumber >= ADVENTURE_ROUNDS) {
      saveAdventure({ stars, adventures: (adventure?.adventures || 0) + 1 });
      setRound(null);
      setRoundNumber(0);
      return;
    }
    saveAdventure({ stars, adventures: adventure?.adventures || 0 });
    setRoundNumber((n) => n + 1);
    setRound(makeRound());
  };

  const resetLocalProgress = () => {
    try {
      window.localStorage.removeItem(ADVENTURE_KEY);
    } catch {
      /* nothing was stored anyway */
    }
    setAdventure({ stars: 0, adventures: 0 });
    setConfirmReset(false);
    setRound(null);
    setRoundNumber(0);
  };

  const earnAlphabetStar = () => {
    logKidsActivity('english', 'home_alphabet_match', 3).then((result) => {
      if (result) router.refresh();
    });
  };

  const lessons = THEME_LESSONS.map((lesson) => {
    const item = KIDS_NAV.find((nav) => nav.key === lesson.navKey)!;
    return { ...item, blurb: lesson.blurb, progress: progress[lesson.navKey] };
  }).filter((lesson) => matchesKidsQuery(lesson, query));

  const others = KIDS_NAV.filter(
    (item) =>
      item.key !== 'home' &&
      item.key !== 'mission' &&
      item.key !== 'rewards' &&
      !THEME_LESSONS.some((lesson) => lesson.navKey === item.key) &&
      matchesKidsQuery(item, query)
  );

  return (
    <div className="space-y-8">
      <section aria-labelledby="adventure-heading" className="kids-banner p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 id="adventure-heading" className="kids-title text-[var(--k-adventure-ink)]">
              Today&apos;s adventure 🚀
            </h1>
            <p className="mt-1 max-w-md text-sm font-bold text-[var(--k-adventure-ink)]">
              Five quick colour taps. Every right answer earns an adventure star, saved on this device.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <p className="kids-stat kids-stat--stars">
              <Star aria-hidden="true" className="h-4 w-4" fill="currentColor" />
              {adventure ? `${adventure.stars} adventure stars` : 'Counting stars…'}
            </p>
            {!round && (
              <button type="button" onClick={startAdventure} className="kids-btn kids-btn--adventure">
                {adventure?.adventures ? 'Play again' : 'Start adventure'}
              </button>
            )}
          </div>
        </div>

        {round ? (
          <div className="kids-panel mt-5 p-4">
            <p className="text-center text-xl font-black text-[var(--k-ink)]">
              Round {roundNumber} of {ADVENTURE_ROUNDS} — tap the <span className="uppercase">{round.answer.name}</span> one!
            </p>
            <div className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-3 sm:grid-cols-4">
              {round.options.map((colour) => (
                <button
                  key={colour.name}
                  type="button"
                  onClick={() => answerRound(colour.name)}
                  aria-label={`Tap the ${colour.name} one`}
                  className={`kids-answer h-20 ${wrongPick === colour.name ? 'kids-answer--wrong' : ''}`}
                  style={{ background: colour.hex }}
                />
              ))}
            </div>
            <p role="status" aria-live="polite" className="mt-4 text-center text-sm font-black">
              {wrongPick ? (
                <span className="text-[#b3261e]">Not that one — have another look!</span>
              ) : (
                <span className="text-[var(--k-green)]">Great! That is {round.answer.name}. +1 star ⭐</span>
              )}
            </p>
          </div>
        ) : (
          <p role="status" className="mt-4 flex items-center gap-2 text-sm font-black text-[var(--k-adventure-ink)]">
            {adventure && adventure.adventures > 0 ? (
              <>
                <PartyPopper aria-hidden="true" className="h-4 w-4" /> {adventure.adventures} adventure
                {adventure.adventures === 1 ? '' : 's'} finished on this device — tap play again for more stars!
              </>
            ) : (
              'Your adventure stars stay on this device and are never sent anywhere.'
            )}
          </p>
        )}
      </section>

      <section aria-labelledby="steps-heading" className="space-y-3">
        <h2 id="steps-heading" className="kids-title text-xl">
          Today&apos;s steps 🎯
        </h2>
        <TodaysLearningStrip steps={steps} rewardDone={rewardDone} rewardUnlocked={rewardUnlocked} />
      </section>

      <section aria-labelledby="lessons-heading" className="space-y-3">
        <h2 id="lessons-heading" className="kids-title text-xl">
          Your lessons ✨
        </h2>
        {lessons.length === 0 ? (
          <p className="kids-sub">No lesson matches “{query}”. Try maths, urdu or quran.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {lessons.map((lesson) => {
              const lessonProgress = lesson.progress || { count: 0, target: 5, doneToday: false };
              const percent = Math.min(100, Math.round((lessonProgress.count / lessonProgress.target) * 100));
              return (
                <Link key={lesson.key} href={lesson.href} className={`kids-card kids-card--${lesson.accent} block p-5`}>
                  <div className="flex items-start justify-between gap-3">
                    <span aria-hidden="true" className="text-4xl">
                      {lesson.emoji}
                    </span>
                    {lessonProgress.doneToday && <span className="kids-chip">Done today ✓</span>}
                  </div>
                  <p className="mt-3 text-lg font-black">{lesson.label}</p>
                  <p className="text-sm font-bold text-white/90">{lesson.blurb}</p>
                  <div
                    className="kids-meter mt-3"
                    role="progressbar"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${lesson.label} activities this week`}
                  >
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs font-black text-white/90">
                    {lessonProgress.count} of {lessonProgress.target} activities this week
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="word-heading" className="kids-panel kids-panel--night p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="kids-label kids-label--light">Word of the day</p>
            <h2 id="word-heading" className="kids-title text-3xl text-white">
              {word ? word.word : 'Loading…'} <span aria-hidden="true">{word?.emoji}</span>
            </h2>
            <p className="mt-1 max-w-md text-sm font-bold text-white/85">{word?.meaning}</p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              className="kids-speak kids-speak--onDark"
              disabled={!word}
              onClick={() => {
                if (!word) return;
                if (speakWord(word.word) === 'no-audio') setShowPronunciation(true);
              }}
            >
              <Volume2 aria-hidden="true" className="h-4 w-4" /> Listen
            </button>
            <p className="text-[11px] font-bold text-white/60">Demo word list built into the app</p>
          </div>
        </div>
        {showPronunciation && word && (
          <p role="status" className="mt-3 rounded-2xl bg-white/10 px-4 py-2 text-sm font-black text-white">
            Say it like: <span className="tracking-wide">{word.say}</span>
            {!isSpeechAvailable() && (
              <span className="block text-xs font-bold text-white/75">This device has no audio, so here is the sound guide instead.</span>
            )}
          </p>
        )}
      </section>

      <section aria-labelledby="alphabet-heading" className="space-y-3">
        <h2 id="alphabet-heading" className="kids-title text-xl">
          Alphabet play 🔤
        </h2>
        <KidsPanel>
          <p className="kids-sub mb-2 text-center">Match the big letter to its small twin — every right answer earns a real star.</p>
          <LetterMatchGame onCorrect={earnAlphabetStar} />
        </KidsPanel>
      </section>

      <section aria-labelledby="stars-heading" className="kids-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="stars-heading" className="kids-title text-xl">
              Your stars 🌟
            </h2>
            <p className="kids-sub">Real stars from every section, plus the adventure stars on this device.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="kids-stat kids-stat--stars">
              <Sparkles aria-hidden="true" className="h-4 w-4" /> {xp} total stars
            </p>
            <p className="kids-stat kids-stat--stars">
              <Trophy aria-hidden="true" className="h-4 w-4" /> {adventure ? `${adventure.stars} on this device` : '—'}
            </p>
            <Link href="/kids/rewards" className="kids-btn kids-btn--soft">
              Reward room
            </Link>
          </div>
        </div>

        <div className="mt-4 border-t-2 border-[var(--k-cream-deep)] pt-4">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm font-bold text-[var(--k-ink)]">Clear adventure stars on this device? Your real stars and badges stay safe.</p>
              <button type="button" onClick={resetLocalProgress} className="kids-btn kids-btn--primary">
                Yes, reset
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="kids-btn kids-btn--soft">
                Keep them
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setConfirmReset(true)} className="kids-btn kids-btn--soft">
                <RotateCcw aria-hidden="true" className="h-4 w-4" /> Reset local progress
              </button>
              <p className="text-xs font-bold text-[var(--k-ink-soft)]">Only clears this device. No personal details are stored here.</p>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="more-heading" className="space-y-3">
        <h2 id="more-heading" className="kids-title text-xl">
          Also in your zone 🎈
        </h2>
        {others.length === 0 ? (
          <p className="kids-sub">Nothing else matches “{query}”.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {others.map((item) => (
              <Link key={item.key} href={item.href} className="kids-panel flex items-center gap-3 p-3">
                <span aria-hidden="true" className="text-2xl">
                  {item.emoji}
                </span>
                <span className="min-w-0 truncate text-sm font-black text-[var(--k-ink)]">{item.label}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
