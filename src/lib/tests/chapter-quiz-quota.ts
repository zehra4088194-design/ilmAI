import 'server-only';
import { createHash } from 'node:crypto';
import type { SubscriptionTier } from '@/types';
import { getPlatformSettings } from '@/lib/platform-settings/server';
import { getPlanFromSettings } from '@/lib/platform-settings/shared';
import { getRedisClient, isRedisConfigured } from '@/lib/redis/client';

/**
 * Chapter testing samples already-saved questions, not an AI provider.
 * Keep its independently configured daily allowance and existing Redis
 * counter namespace; the shared AI wallet must never be checked/debited here.
 */
export type ChapterQuizQuota = { limit: number; remaining: number; reset: number };
type Context = { counterKey: string; limit: number; reset: number };
type CachedResult = { fingerprint: string; body: string };
type Lookup = { kind: 'miss' } | { kind: 'conflict' } | { kind: 'success'; body: string };
type Commit =
  | { kind: 'conflict' }
  | { kind: 'exhausted'; quota: ChapterQuizQuota }
  | { kind: 'success'; body: string; quota: ChapterQuizQuota };

const memoryCounters = new Map<string, { count: number; reset: number }>();
const memoryResults = new Map<string, CachedResult & { reset: number }>();
let nextCleanup = 0;

function cleanup(now = Date.now()) {
  if (now < nextCleanup) return;
  nextCleanup = now + 60_000;
  for (const [key, value] of memoryCounters) if (value.reset <= now) memoryCounters.delete(key);
  for (const [key, value] of memoryResults) if (value.reset <= now) memoryResults.delete(key);
}

export async function chapterQuizContext(userId: string, tier: SubscriptionTier): Promise<Context> {
  const settings = await getPlatformSettings();
  const now = new Date();
  const reset = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return {
    counterKey: `ilm-ai:ratelimit:quiz:${userId}:day:${now.toISOString().slice(0, 10)}`,
    limit: getPlanFromSettings(settings, tier).limits.quizDaily,
    reset,
  };
}

function status(ctx: Context, count: number): ChapterQuizQuota {
  return {
    limit: ctx.limit,
    remaining: ctx.limit < 0 ? -1 : Math.max(0, ctx.limit - count),
    reset: ctx.reset,
  };
}

async function availableRedis() {
  const redis = await getRedisClient();
  // If a configured shared Redis goes down, fail instead of switching to a
  // fresh per-instance counter and allowing extra attempts or duplicate debit.
  if (!redis && isRedisConfigured()) throw new Error('Chapter test quota unavailable');
  return redis;
}

function validateWindow(ctx: Context) {
  if (Date.now() >= ctx.reset) throw new Error('Chapter test quota window changed; retry');
}

function requestKey(ctx: Context, requestId: string) {
  return `${ctx.counterKey}:request:${requestId}`;
}

function readMemoryCount(ctx: Context) {
  return memoryCounters.get(ctx.counterKey)?.count ?? 0;
}

export function chapterQuizFingerprint(normalizedRequest: object) {
  return createHash('sha256').update(JSON.stringify(normalizedRequest)).digest('hex');
}

export async function readChapterQuizQuota(ctx: Context): Promise<ChapterQuizQuota> {
  validateWindow(ctx);
  const redis = await availableRedis();
  if (redis) {
    const count = Number((await redis.get(ctx.counterKey)) ?? 0);
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid chapter test quota counter');
    return status(ctx, count);
  }
  cleanup();
  return status(ctx, readMemoryCount(ctx));
}

export async function replayChapterQuiz(ctx: Context, requestId: string, fingerprint: string): Promise<Lookup> {
  validateWindow(ctx);
  const redis = await availableRedis();
  const key = requestKey(ctx, requestId);
  let cached: CachedResult | undefined;
  if (redis) {
    const saved = await redis.get(key);
    if (saved !== null) cached = { fingerprint: saved.slice(0, 64), body: saved.slice(65) };
  } else {
    cleanup();
    cached = memoryResults.get(key);
  }
  if (!cached) return { kind: 'miss' };
  if (cached.fingerprint !== fingerprint) return { kind: 'conflict' };
  return { kind: 'success', body: cached.body };
}

// The counter check, increment and response cache must have a single atomic
// commit. A concurrent identical retry replays the first paper; a distinct
// request can never cross the daily allowance. No provider credit is reserved.
export const COMMIT_CHAPTER_QUIZ_SCRIPT = `
local now = redis.call('TIME')
local timestamp = tonumber(now[1]) * 1000 + math.floor(tonumber(now[2]) / 1000)
local resetAt = tonumber(ARGV[2])
if timestamp >= resetAt then return {'expired', 0, ''} end
local limit = tonumber(ARGV[1])
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if not current or current < 0 or current ~= math.floor(current) then return {'invalid', 0, ''} end
local cached = redis.call('GET', KEYS[2])
if cached then
  if string.sub(cached, 1, 64) ~= ARGV[3] then return {'conflict', current, ''} end
  return {'success', current, string.sub(cached, 66)}
end
if limit >= 0 and current >= limit then return {'exhausted', current, ''} end
-- Store the replay first so a response is never counted without a replay.
-- The whole script is atomic with respect to other Redis clients.
redis.call('SET', KEYS[2], ARGV[3] .. ':' .. ARGV[4], 'PXAT', resetAt)
if limit >= 0 then
  current = redis.call('INCR', KEYS[1])
  redis.call('PEXPIREAT', KEYS[1], resetAt)
end
return {'success', current, ARGV[4]}
`;

export async function commitChapterQuiz(
  ctx: Context,
  requestId: string,
  fingerprint: string,
  body: string
): Promise<Commit> {
  validateWindow(ctx);
  const redis = await availableRedis();
  if (redis) {
    const [kind, count, saved] = (await redis.eval(COMMIT_CHAPTER_QUIZ_SCRIPT, {
      keys: [ctx.counterKey, requestKey(ctx, requestId)],
      arguments: [String(ctx.limit), String(ctx.reset), fingerprint, body],
    })) as [string, number | string, string];
    if (kind === 'conflict') return { kind };
    if (kind === 'exhausted') return { kind, quota: status(ctx, Number(count)) };
    if (kind === 'success') return { kind, body: saved, quota: status(ctx, Number(count)) };
    throw new Error('Chapter test quota window changed; retry');
  }

  cleanup();
  validateWindow(ctx);
  // There are no await points between reading and recording the counter in
  // the single-process fallback, so concurrent requests cannot double-spend.
  const key = requestKey(ctx, requestId);
  const cached = memoryResults.get(key);
  let count = readMemoryCount(ctx);
  if (cached) {
    if (cached.fingerprint !== fingerprint) return { kind: 'conflict' };
    return { kind: 'success', body: cached.body, quota: status(ctx, count) };
  }
  if (ctx.limit >= 0 && count >= ctx.limit) return { kind: 'exhausted', quota: status(ctx, count) };
  memoryResults.set(key, { fingerprint, body, reset: ctx.reset });
  if (ctx.limit >= 0) {
    count += 1;
    memoryCounters.set(ctx.counterKey, { count, reset: ctx.reset });
  }
  return { kind: 'success', body, quota: status(ctx, count) };
}
