import { describe, it, expect } from 'vitest';
import {
  computeDomainScores,
  computeReadiness,
  selectQuestions,
} from '../src/lib/practice';
import type { PracticeQuestion, DomainScore } from '../src/lib/practice';
import type { PracticeResultRow } from '../src/lib/db';

const NOW = new Date('2026-06-13T12:00:00Z').getTime();

function row(
  id: number,
  opts: { exam?: string; domain?: string; correct?: boolean; daysAgo?: number },
): PracticeResultRow {
  return {
    id,
    sessionId: 'sess-1',
    questionId: `q${id}`,
    exam: opts.exam ?? 'AZ-500',
    domain: opts.domain ?? 'Identity',
    correct: opts.correct ?? true,
    chosenAnswer: 'A',
    reviewedAt: NOW - (opts.daysAgo ?? 0) * 86_400_000,
  };
}

const Q_IDENTITY: PracticeQuestion = {
  id: 'az-q1', exam: 'AZ-500', domain: 'Identity',
  difficulty: 1, stem: 'S', choices: { A: 'a', B: 'b', C: 'c', D: 'd' },
  answer: 'A', explanation: 'E', refs: ['/units/01/'],
};
const Q_OPS: PracticeQuestion = {
  id: 'az-q2', exam: 'AZ-500', domain: 'Security operations',
  difficulty: 2, stem: 'S2', choices: { A: 'a', B: 'b', C: 'c', D: 'd' },
  answer: 'B', explanation: 'E2', refs: ['/units/06/'],
};
const Q_SC: PracticeQuestion = {
  id: 'sc-q1', exam: 'SC-100', domain: 'SecOps, identity and compliance',
  difficulty: 2, stem: 'S3', choices: { A: 'a', B: 'b', C: 'c', D: 'd' },
  answer: 'C', explanation: 'E3', refs: ['/units/01/'],
};
const ALL_Q = [Q_IDENTITY, Q_OPS, Q_SC];

// ── computeDomainScores ────────────────────────────────────────────────────

describe('computeDomainScores', () => {
  it('returns empty array with no results', () => {
    expect(computeDomainScores([], 'AZ-500', NOW)).toEqual([]);
  });

  it('aggregates correct/total per domain', () => {
    const rows = [
      row(1, { domain: 'Identity', correct: true }),
      row(2, { domain: 'Identity', correct: true }),
      row(3, { domain: 'Identity', correct: false }),
      row(4, { domain: 'Security operations', correct: true }),
    ];
    const scores = computeDomainScores(rows, 'AZ-500', NOW);
    const id = scores.find(s => s.domain === 'Identity')!;
    expect(id.correct).toBe(2);
    expect(id.total).toBe(3);
    expect(id.pct).toBe(67);
    const ops = scores.find(s => s.domain === 'Security operations')!;
    expect(ops.pct).toBe(100);
  });

  it('excludes results outside the 30-day window', () => {
    const rows = [
      row(1, { correct: true, daysAgo: 0 }),
      row(2, { correct: false, daysAgo: 31 }),
    ];
    const scores = computeDomainScores(rows, 'AZ-500', NOW);
    expect(scores[0]?.total).toBe(1);
    expect(scores[0]?.correct).toBe(1);
  });

  it('filters by exam when exam is not "both"', () => {
    const rows = [
      row(1, { exam: 'AZ-500', correct: true }),
      row(2, { exam: 'SC-100', correct: false }),
    ];
    const az = computeDomainScores(rows, 'AZ-500', NOW);
    expect(az.every(s => s.total > 0)).toBe(true);
    const total = az.reduce((s, d) => s + d.total, 0);
    expect(total).toBe(1);
  });

  it('includes all exams when exam is "both"', () => {
    const rows = [
      row(1, { exam: 'AZ-500', correct: true }),
      row(2, { exam: 'SC-100', correct: true }),
    ];
    const all = computeDomainScores(rows, 'both', NOW);
    const total = all.reduce((s, d) => s + d.total, 0);
    expect(total).toBe(2);
  });

  it('sorts by ascending pct so weakest domain is first', () => {
    const rows = [
      row(1, { domain: 'Identity', correct: true }),
      row(2, { domain: 'Security operations', correct: false }),
    ];
    const scores = computeDomainScores(rows, 'AZ-500', NOW);
    expect(scores[0]?.pct).toBeLessThanOrEqual(scores[scores.length - 1]?.pct ?? 100);
  });
});

// ── computeReadiness ───────────────────────────────────────────────────────

describe('computeReadiness', () => {
  it('returns null overall and null weakestDomain with no data', () => {
    const r = computeReadiness([], 'AZ-500', NOW);
    expect(r.overall).toBeNull();
    expect(r.weakestDomain).toBeNull();
    expect(r.totalAnswered).toBe(0);
  });

  it('sets overall when all domains are at or above 60%', () => {
    const rows = [
      row(1, { domain: 'A', correct: true }),
      row(2, { domain: 'A', correct: true }),
      row(3, { domain: 'B', correct: true }),
    ];
    const r = computeReadiness(rows, 'AZ-500', NOW);
    expect(r.overall).not.toBeNull();
    expect(r.overall).toBeGreaterThanOrEqual(60);
  });

  it('returns null overall when any domain is below 60%', () => {
    const rows = [
      row(1, { domain: 'Identity', correct: true }),
      // 3 wrong, 1 right → 25%
      row(2, { domain: 'Security operations', correct: false }),
      row(3, { domain: 'Security operations', correct: false }),
      row(4, { domain: 'Security operations', correct: false }),
      row(5, { domain: 'Security operations', correct: true }),
    ];
    const r = computeReadiness(rows, 'AZ-500', NOW);
    expect(r.overall).toBeNull();
  });

  it('weakestDomain matches the lowest-pct domain', () => {
    const rows = [
      row(1, { domain: 'A', correct: true }),
      row(2, { domain: 'A', correct: true }),
      row(3, { domain: 'B', correct: false }), // 0%
    ];
    const r = computeReadiness(rows, 'AZ-500', NOW);
    expect(r.weakestDomain).toBe('B');
  });
});

// ── selectQuestions ────────────────────────────────────────────────────────

// Deterministic RNG (linear congruential) so tests are reproducible.
function seededRng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('selectQuestions', () => {
  it('returns all questions when count >= pool size', () => {
    const qs = selectQuestions(ALL_Q, 'both', 'study', [], 100, seededRng(1));
    expect(qs).toHaveLength(ALL_Q.length);
  });

  it('filters by exam when exam is not "both"', () => {
    const qs = selectQuestions(ALL_Q, 'AZ-500', 'study', [], 100, seededRng(2));
    expect(qs.every(q => q.exam === 'AZ-500')).toBe(true);
  });

  it('returns exactly count questions when pool is large enough', () => {
    // 7 AZ-500 in the real bank — use ALL_Q (2 AZ-500) and cap at 1
    const qs = selectQuestions(ALL_Q, 'AZ-500', 'study', [], 1, seededRng(3));
    expect(qs).toHaveLength(1);
  });

  it('weak-area mode draws more from low-scoring domains over many samples', () => {
    const domainScores: DomainScore[] = [
      { domain: 'Identity', correct: 0, total: 10, pct: 0 },
      { domain: 'Security operations', correct: 10, total: 10, pct: 100 },
    ];
    const TRIALS = 200;
    let identityCount = 0;
    for (let i = 0; i < TRIALS; i++) {
      const qs = selectQuestions(
        [Q_IDENTITY, Q_OPS], 'AZ-500', 'weak', domainScores, 1, seededRng(i),
      );
      if (qs[0]?.domain === 'Identity') identityCount++;
    }
    // With weight 100 for identity vs weight 0+10=10 for ops,
    // identity should appear far more than 50% of the time.
    expect(identityCount).toBeGreaterThan(TRIALS * 0.7);
  });

  it('study mode with no scores shuffles uniformly (spot-check both exams appear)', () => {
    const both = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const qs = selectQuestions(ALL_Q, 'both', 'study', [], 2, seededRng(i));
      qs.forEach(q => both.add(q.exam));
    }
    expect(both.has('AZ-500')).toBe(true);
    expect(both.has('SC-100')).toBe(true);
  });
});
