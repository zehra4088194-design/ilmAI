import { describe, expect, it } from 'vitest';
import { creditsToUsd, formatCredits, minorUnitsToAmount, studyUnitsToCredits, usdToCredits } from './math';

describe('usdToCredits (1 credit = $0.0001 at 10,000 credits per USD)', () => {
  it('converts exact amounts', () => {
    expect(usdToCredits(0.0001, 10000, { minCredits: 0 })).toBe(1);
    expect(usdToCredits(0.01, 10000)).toBe(100);
    expect(usdToCredits(1, 10000)).toBe(10000);
  });
  it('always rounds UP so the platform never undercharges', () => {
    expect(usdToCredits(0.00011, 10000, { minCredits: 0 })).toBe(2);
    expect(usdToCredits(0.000101, 10000, { minCredits: 0 })).toBe(2);
    expect(usdToCredits(0.00000001, 10000, { minCredits: 0 })).toBe(1);
  });
  it('is not fooled by binary float noise', () => {
    expect(usdToCredits(0.1 + 0.2, 10000)).toBe(3000);
    expect(usdToCredits(0.07, 10000)).toBe(700);
  });
  it('applies the minimum charge per message', () => {
    expect(usdToCredits(0, 10000)).toBe(1);
    expect(usdToCredits(0, 10000, { minCredits: 5 })).toBe(5);
    expect(usdToCredits(0.0002, 10000, { minCredits: 5 })).toBe(5);
  });
  it('applies the model multiplier and honours a changed credits_per_usd', () => {
    expect(usdToCredits(0.01, 10000, { multiplier: 4 })).toBe(400);
    expect(usdToCredits(0.01, 20000)).toBe(200);
    expect(usdToCredits(0.01, 5000)).toBe(50);
  });
  it('rejects invalid input', () => {
    expect(() => usdToCredits(-1, 10000)).toThrow(RangeError);
    expect(() => usdToCredits(Number.NaN, 10000)).toThrow(RangeError);
    expect(() => usdToCredits(1, 0)).toThrow(RangeError);
    expect(() => usdToCredits(1, 10000, { multiplier: 0 })).toThrow(RangeError);
  });
});

describe('creditsToUsd', () => {
  it('is the inverse at the default rate', () => {
    expect(creditsToUsd(12000, 10000)).toBe(1.2);
    expect(creditsToUsd(1, 10000)).toBe(0.0001);
    expect(creditsToUsd(0, 10000)).toBe(0);
  });
  it('rejects fractions and negatives', () => {
    expect(() => creditsToUsd(1.5, 10000)).toThrow(RangeError);
    expect(() => creditsToUsd(-1, 10000)).toThrow(RangeError);
  });
});

describe('studyUnitsToCredits (flat study feature price)', () => {
  it('keeps parity with the legacy plans at weight 20: 600 units = 12,000 credits, 1,500 = 30,000', () => {
    expect(studyUnitsToCredits(600, 20)).toBe(12000);
    expect(studyUnitsToCredits(1500, 20)).toBe(30000);
    expect(studyUnitsToCredits(1, 20)).toBe(20);
    expect(studyUnitsToCredits(8, 20)).toBe(160);
  });
  it('never charges zero', () => {
    expect(studyUnitsToCredits(0, 20)).toBe(1);
  });
});

describe('minorUnitsToAmount (Paddle money strings)', () => {
  it('converts minor units', () => {
    expect(minorUnitsToAmount('299')).toBe(2.99);
    expect(minorUnitsToAmount(4790)).toBe(47.9);
    expect(minorUnitsToAmount('0')).toBe(0);
  });
  it('returns null for missing or bad values', () => {
    expect(minorUnitsToAmount(null)).toBeNull();
    expect(minorUnitsToAmount('')).toBeNull();
    expect(minorUnitsToAmount('abc')).toBeNull();
    expect(minorUnitsToAmount('-5')).toBeNull();
    expect(minorUnitsToAmount(' ')).toBeNull();
    expect(minorUnitsToAmount('2.99')).toBeNull();
    expect(minorUnitsToAmount(2.99)).toBeNull();
    expect(minorUnitsToAmount('1e3')).toBeNull();
  });
});

describe('formatCredits', () => {
  it('formats with separators and clamps', () => {
    expect(formatCredits(12000)).toBe('12,000');
    expect(formatCredits(-4)).toBe('0');
  });
});
