import type { ReviewLogRow } from './db';

export interface StreakResult {
  streak: number;    // consecutive calendar days ending today or yesterday
  todayCount: number;
  last30: number[];  // review counts per day; index 0 = 29 days ago, 29 = today
}

// Local YYYY-MM-DD so the streak is anchored to the user's calendar day.
function toDateStr(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString('en-CA');
}

export function computeStreak(reviews: ReviewLogRow[], nowMs: number): StreakResult {
  const byDay = new Map<string, number>();
  for (const r of reviews) {
    const d = toDateStr(r.review);
    byDay.set(d, (byDay.get(d) ?? 0) + 1);
  }

  const todayStr = toDateStr(nowMs);
  const todayCount = byDay.get(todayStr) ?? 0;

  const last30: number[] = Array.from({ length: 30 }, (_, i) =>
    byDay.get(toDateStr(nowMs - (29 - i) * 86_400_000)) ?? 0
  );

  // Walk back from today; if today has no reviews yet, check if yesterday's
  // streak is still intact (streak shown as "active" until midnight).
  let streak = 0;
  const startMs = byDay.has(todayStr) ? nowMs : nowMs - 86_400_000;
  if (byDay.has(toDateStr(startMs))) {
    let cursor = startMs;
    while (byDay.has(toDateStr(cursor))) {
      streak++;
      cursor -= 86_400_000;
    }
  }

  return { streak, todayCount, last30 };
}
