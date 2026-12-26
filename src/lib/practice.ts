import type { PracticeResultRow } from './db';

export interface PracticeQuestion {
  id: string;
  exam: string;
  domain: string;
  difficulty: number;
  stem: string;
  choices: Record<string, string>;
  answer: string;
  explanation: string;
  refs: string[];
}

export interface DomainScore {
  domain: string;
  correct: number;
  total: number;
  pct: number;
}

export interface ReadinessResult {
  domains: DomainScore[];
  // null when any domain is below 60% threshold or no data exists
  overall: number | null;
  weakestDomain: string | null;
  totalAnswered: number;
}

// computeDomainScores returns per-domain accuracy from the last `days` calendar
// days. Pass exam='both' to aggregate across all exams.
// nowMs is injected so callers can pass Date.now() and tests use a fixed value.
export function computeDomainScores(
  results: PracticeResultRow[],
  exam: string,
  nowMs: number,
  days = 30,
): DomainScore[] {
  const cutoff = nowMs - days * 86_400_000;
  const byDomain = new Map<string, { correct: number; total: number }>();

  for (const r of results) {
    if (exam !== 'both' && r.exam !== exam) continue;
    if (r.reviewedAt < cutoff) continue;
    const s = byDomain.get(r.domain) ?? { correct: 0, total: 0 };
    s.total++;
    if (r.correct) s.correct++;
    byDomain.set(r.domain, s);
  }

  return [...byDomain.entries()]
    .map(([domain, s]) => ({
      domain,
      correct: s.correct,
      total: s.total,
      pct: Math.round((s.correct / s.total) * 100),
    }))
    .sort((a, b) => a.pct - b.pct);
}

// computeReadiness derives the exam readiness composite from domain scores.
// overall is null when any domain is below the 60% pass threshold.
export function computeReadiness(
  results: PracticeResultRow[],
  exam: string,
  nowMs: number,
  days = 30,
): ReadinessResult {
  const domains = computeDomainScores(results, exam, nowMs, days);
  const totalAnswered = domains.reduce((s, d) => s + d.total, 0);
  const weakestDomain = domains.length > 0 ? (domains[0]?.domain ?? null) : null;

  let overall: number | null = null;
  if (totalAnswered > 0 && domains.every(d => d.pct >= 60)) {
    overall = Math.round(
      domains.reduce((sum, d) => sum + d.pct * d.total, 0) / totalAnswered,
    );
  }

  return { domains, overall, weakestDomain, totalAnswered };
}

// selectQuestions draws `count` questions from the pool for the given mode.
// rng is injected (pass Math.random in the browser, a seeded function in tests).
export function selectQuestions(
  questions: PracticeQuestion[],
  exam: string,
  mode: 'study' | 'timed' | 'weak',
  domainScores: DomainScore[],
  count: number,
  rng: () => number,
): PracticeQuestion[] {
  const pool = exam === 'both' ? [...questions] : questions.filter(q => q.exam === exam);
  const cap = Math.min(count, pool.length);

  if (mode !== 'weak' || domainScores.length === 0) {
    return fisherYates(pool, rng).slice(0, cap);
  }

  // Weak-area: weight each question by inverse of its domain's recent accuracy.
  // Domains with no history default to weight 50 (moderate priority).
  const scoreMap = new Map(domainScores.map(d => [d.domain, d.pct]));
  const weighted = pool.map(q => ({
    q,
    weight: Math.max(100 - (scoreMap.get(q.domain) ?? 50), 10),
  }));
  return weightedSample(weighted, cap, rng);
}

function fisherYates<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function weightedSample<T>(
  items: { q: T; weight: number }[],
  count: number,
  rng: () => number,
): T[] {
  const result: T[] = [];
  const pool = [...items];
  while (result.length < count && pool.length > 0) {
    let rand = rng() * pool.reduce((s, w) => s + w.weight, 0);
    let idx = 0;
    for (; idx < pool.length - 1; idx++) {
      if (rand <= pool[idx]!.weight) break;
      rand -= pool[idx]!.weight;
    }
    result.push(pool[idx]!.q);
    pool.splice(idx, 1);
  }
  return result;
}
