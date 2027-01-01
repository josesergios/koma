import { describe, expect, it } from 'vitest';
import {
  formatCardReleaseSchedule,
  formatDetailReleaseSchedule,
  isLongHiatusRelease,
} from '../schedule';

describe('smart release schedule formatting', () => {
  // Base reference: Fri 2027-01-01 10:00:00 UTC
  const nowMs = Date.UTC(2027, 0, 1, 10, 0, 0);

  it('formats same-day and next-day releases as Hoje / Amanhã', () => {
    const todayEp = {
      status: 'RELEASING',
      nextAiringEpisode: { airingAt: Math.floor((nowMs + 3 * 3600_000) / 1000), episode: 5 },
    };
    const tomorrowEp = {
      status: 'RELEASING',
      nextAiringEpisode: { airingAt: Math.floor((nowMs + 26 * 3600_000) / 1000), episode: 6 },
    };

    expect(formatCardReleaseSchedule(todayEp, nowMs)).toMatch(/^Hoje • /);
    expect(formatCardReleaseSchedule(tomorrowEp, nowMs)).toMatch(/^Amanhã • /);
    expect(isLongHiatusRelease(todayEp, nowMs)).toBe(false);
  });

  it('formats episodes 2-6 days away with weekday, and 7-29 days away with DD/MM and countdown', () => {
    const thisWeek = {
      status: 'RELEASING',
      nextAiringEpisode: { airingAt: Math.floor((nowMs + 2 * 86_400_000 + 3600_000) / 1000), episode: 4 },
    };
    const nineDaysAway = {
      status: 'RELEASING',
      nextAiringEpisode: { airingAt: Math.floor((nowMs + 9 * 86_400_000 + 3600_000) / 1000), episode: 13 },
    };

    expect(formatCardReleaseSchedule(thisWeek, nowMs)).toMatch(/• \d{2}:\d{2}$/);
    expect(formatCardReleaseSchedule(nineDaysAway, nowMs)).toBe('10/01 • em 9d');
    expect(formatDetailReleaseSchedule(nineDaysAway, nowMs)).toContain('10/01');
    expect(formatDetailReleaseSchedule(nineDaysAway, nowMs)).toContain('(em 9d)');
    expect(isLongHiatusRelease(nineDaysAway, nowMs)).toBe(false);
  });

  it('flags 30+ day breaks as Volta DD/MM and long hiatus', () => {
    const hiatus = {
      status: 'RELEASING',
      nextAiringEpisode: { airingAt: Math.floor((nowMs + 93 * 86_400_000) / 1000), episode: 1181 },
    };

    expect(isLongHiatusRelease(hiatus, nowMs)).toBe(true);
    expect(formatCardReleaseSchedule(hiatus, nowMs)).toBe('Volta 04/04');
    expect(formatDetailReleaseSchedule(hiatus, nowMs)).toContain('Volta');
    expect(formatDetailReleaseSchedule(hiatus, nowMs)).toContain('04/04');
    expect(formatDetailReleaseSchedule(hiatus, nowMs)).toContain('(em 93d)');
  });
});
