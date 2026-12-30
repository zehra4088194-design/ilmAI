import { describe, expect, it } from 'vitest';
import { estimateTextReservation, selectTextReservation } from './text-reservation';
import { chargeTextUsage } from '../ai/provider-usage';

describe('Study text reservation', () => {
  const fixed = { holdCredits: 10 };
  const expanded = { holdCredits: 10, maxHoldCredits: 30 };
  it('preserves existing fixed settings without an explicit higher limit', () => {
    expect(selectTextReservation(fixed, 470, false)).toEqual({ credits: 10, balanceLimited: false });
  });
  it('allows a normal longer answer within the approved maximum, without changing its charge', () => {
    const charge = chargeTextUsage({promptTokens: 1082, completionTokens: 1100, totalTokens: 2182, costUsd: null, raw: {}},
      {creditsPerUsd: 10000, minCreditsPerMsg: 1, multiplier: 1},
      {inputUsdPerMillion: .33, outputUsdPerMillion: .71});
    expect(charge.credits).toBe(12);
    expect(charge.credits).toBeGreaterThan(selectTextReservation(fixed, 470, false)!.credits);
    expect(charge.credits).toBeLessThanOrEqual(selectTextReservation(expanded, 470, false)!.credits);
  });
  it('does not require the maximum from a user who only has the existing minimum', () => {
    expect(selectTextReservation(expanded, 10, false)).toEqual({ credits: 10, balanceLimited: true });
    expect(selectTextReservation(expanded, 14, false)).toEqual({ credits: 14, balanceLimited: true });
  });
  it('does not reserve more than the approved maximum', () => {
    expect(selectTextReservation(expanded, 470, false)).toEqual({ credits: 30, balanceLimited: false });
  });
  it('estimates a normal chat without unnecessarily holding the full approved maximum', () => {
    const estimate = estimateTextReservation([{inputUsdPerMillion:.33,outputUsdPerMillion:.71}], 4000, 1100, 10000, 1);
    expect(estimate).toBe(22);
    expect(selectTextReservation({holdCredits:10,maxHoldCredits:200},470,false,estimate)).toEqual({credits:22,balanceLimited:false});
    expect(selectTextReservation({holdCredits:10,maxHoldCredits:200},20,false,estimate)).toEqual({credits:20,balanceLimited:true});
  });
  it('preserves the prior minimum and refuses frozen or invalid balances', () => {
    expect(selectTextReservation(expanded, 9, false)).toBeNull();
    expect(selectTextReservation(expanded, 470, true)).toBeNull();
    expect(selectTextReservation(expanded, NaN, false)).toBeNull();
  });
});
