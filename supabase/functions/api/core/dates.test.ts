import { describe, expect, it } from 'vitest';
import { isoWeek, localDay } from './dates.ts';

describe('localDay', () => {
  it('uses the player time zone', () => {
    expect(localDay('2026-12-01T23:30:00Z', 'Europe/Paris')).toBe('2026-12-02');
    expect(localDay('2026-12-01T23:30:00Z', 'America/New_York')).toBe('2026-12-01');
  });

  it('falls back to Europe/Paris on an unknown zone', () => {
    expect(localDay('2026-12-01T23:30:00Z', 'Mars/Olympus')).toBe('2026-12-02');
  });
});

describe('isoWeek', () => {
  it.each([
    ['2026-12-04', '2026-W49'],
    ['2026-11-30', '2026-W49'],
    ['2026-12-06', '2026-W49'],
    ['2026-12-07', '2026-W50'],
    ['2026-01-01', '2026-W01'],
    ['2027-01-01', '2026-W53'],
    ['2024-12-30', '2025-W01'],
  ])('%s → %s', (day, week) => expect(isoWeek(day)).toBe(week));
});
