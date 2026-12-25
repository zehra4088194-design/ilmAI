// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { pickDistinctQuestionGroups } from './paper-selection';

describe('mixed chapter question matching', () => {
  it('moves a repeated stem to the constrained type rather than creating duplicate or avoidable shortage', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      const selected = pickDistinctQuestionGroups({
        long: [{ q: 'Solve x?', modelAnswer: 'x' }, { q: 'Define y', modelAnswer: 'y' }],
        numerical: [{ q: 'solve  x', modelAnswer: 'x' }],
      }, { long: 1, numerical: 1 }, undefined);
      expect(selected.long.map(q => q.q)).toEqual(['Define y']);
      expect(selected.numerical.map(q => q.q)).toEqual(['solve  x']);
    } finally { random.mockRestore(); }
  });
  it('reports genuine shortages without repeating stems across question categories', () => {
    const selected = pickDistinctQuestionGroups({
      short: [{ q: 'What is DNA?' }],
      vocab: [{ q: 'what is dna' }],
    }, { short: 1, vocab: 1 }, undefined);
    expect(selected.short.length + selected.vocab.length).toBe(1);
  });
});
