import { describe, it, expect } from 'vitest';
import { computeStreak } from '../src/lib/streak';

// Noon on 2026-06-13 UTC — avoids midnight edge cases in any western timezone.
const NOW = new Date('2026-06-13T12:00:00Z').getTime();

function daysAgo(n: number): number {
  return NOW - n * 86_400_000;
}

function rev(id: number, epochMs: number) {
  return { id, cardId: `c${id}`, rating: 4, review: epochMs };
}

describe('computeStreak', () => {
  it('returns zeros with no reviews', () => {
    const r = computeStreak([], NOW);
    expect(r.streak).toBe(0);
    expect(r.todayCount).toBe(0);
    expect(r.last30).toHaveLength(30);
    expect(r.last30.every((n) => n === 0)).toBe(true);
  });

  it('counts a single review today as streak=1 todayCount=1', () => {
    const r = computeStreak([rev(1, daysAgo(0))], NOW);
    expect(r.streak).toBe(1);
    expect(r.todayCount).toBe(1);
  });

  it('counts three consecutive days', () => {
    const reviews = [rev(1, daysAgo(0)), rev(2, daysAgo(1)), rev(3, daysAgo(2))];
    expect(computeStreak(reviews, NOW).streak).toBe(3);
  });

  it('breaks streak on a gap', () => {
    // today + 2 days ago — yesterday is the gap
    const reviews = [rev(1, daysAgo(0)), rev(2, daysAgo(2))];
    expect(computeStreak(reviews, NOW).streak).toBe(1);
  });

  it('keeps yesterday streak alive when today has no reviews yet', () => {
    const r = computeStreak([rev(1, daysAgo(1)), rev(2, daysAgo(2))], NOW);
    expect(r.streak).toBe(2);
    expect(r.todayCount).toBe(0);
  });

  it('returns streak=0 when only older reviews exist (no today/yesterday)', () => {
    const r = computeStreak([rev(1, daysAgo(3)), rev(2, daysAgo(5))], NOW);
    expect(r.streak).toBe(0);
  });

  it('aggregates multiple reviews on the same day into one count', () => {
    const reviews = [rev(1, daysAgo(0)), rev(2, daysAgo(0) + 1000), rev(3, daysAgo(0) + 2000)];
    const r = computeStreak(reviews, NOW);
    expect(r.streak).toBe(1);
    expect(r.todayCount).toBe(3);
    expect(r.last30[29]).toBe(3);
  });

  it('populates last30 with per-day counts', () => {
    const reviews = [
      rev(1, daysAgo(0)),         // today     → index 29
      rev(2, daysAgo(0) + 1000),  // today again
      rev(3, daysAgo(1)),         // yesterday → index 28
      rev(4, daysAgo(29)),        // 29d ago   → index 0
    ];
    const r = computeStreak(reviews, NOW);
    expect(r.last30[29]).toBe(2);
    expect(r.last30[28]).toBe(1);
    expect(r.last30[0]).toBe(1);
    expect(r.last30[1]).toBe(0);
  });
});
