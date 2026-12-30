import { describe, expect, it } from 'vitest';
import { computeIncrementProgress, computeProgressPercent } from '../entryRules';

describe('computeIncrementProgress', () => {
  it('increments progress by 1 without changing WATCHING status before the end', () => {
    const result = computeIncrementProgress({ progress: 4, status: 'WATCHING' }, 12);
    expect(result).toEqual({
      progress: 5,
      status: 'WATCHING',
      autoCompleted: false,
    });
  });

  it('automatically transitions status to COMPLETED upon reaching total episodes/chapters', () => {
    const result = computeIncrementProgress({ progress: 11, status: 'WATCHING' }, 12);
    expect(result).toEqual({
      progress: 12,
      status: 'COMPLETED',
      autoCompleted: true,
    });
  });

  it('clamps progress so it does not exceed known total units', () => {
    const result = computeIncrementProgress({ progress: 12, status: 'COMPLETED' }, 12);
    expect(result).toEqual({
      progress: 12,
      status: 'COMPLETED',
      autoCompleted: false,
    });
  });

  it('allows unbounded increments when total units are unknown (ongoing series)', () => {
    const result = computeIncrementProgress({ progress: 1124, status: 'WATCHING' }, null);
    expect(result).toEqual({
      progress: 1125,
      status: 'WATCHING',
      autoCompleted: false,
    });
  });

  it('moves PLANNING entries to WATCHING on first increment', () => {
    const result = computeIncrementProgress({ progress: 0, status: 'PLANNING' }, 24);
    expect(result).toEqual({
      progress: 1,
      status: 'WATCHING',
      autoCompleted: false,
    });
  });
});

describe('computeProgressPercent', () => {
  it('computes bounded percentage for known totals', () => {
    expect(computeProgressPercent(6, 12)).toBe(50);
    expect(computeProgressPercent(15, 12)).toBe(100);
    expect(computeProgressPercent(0, 12)).toBe(0);
  });

  it('returns fallback progress bar value for unknown totals', () => {
    expect(computeProgressPercent(0, null)).toBe(0);
    expect(computeProgressPercent(5, null)).toBe(15);
  });
});
