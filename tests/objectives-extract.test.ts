import { describe, it, expect } from 'vitest';
import { parseObjectives, extractObjectives, EXPECTED } from '../src/scripts/objectives-extract.mjs';

interface Objective { id: string; exam: string; unit: number; unitUrl: string; text: string }
interface Counts { 'AZ-500': number; 'SC-100': number; byUnit: Record<string, { 'AZ-500': number; 'SC-100': number }> }

const FIXTURE = `
# Appendix

## B. Exam-objective coverage map

### Per-unit counts

| Unit | AZ-500 | SC-100 |
|---|---:|---:|
| [[Unit 1\\|U1]] | 2 | 1 |

### AZ-500 objective → unit

#### [[Unit 1 — Identity, Access & Privileged Access]] (2)
- Sample topic about roles
- Sample topic about identities

#### [[Unit 2 — Secure Networking & Edge Protection]] (1)
- Sample topic about Private Endpoints

### SC-100 objective → unit

#### [[Unit 1 — Identity, Access & Privileged Access]] (1)
- Sample topic about sign-in design

## C. Consolidated authoritative references

- [Not an objective](https://learn.microsoft.com/x)
`;

describe('parseObjectives — fixture', () => {
  const { objectives, mismatches } = parseObjectives(FIXTURE);
  const counts = parseObjectives(FIXTURE).counts as Counts;
  const objs = objectives as Objective[];

  it('extracts exactly the objective bullets (not the §C link)', () => {
    expect(objs).toHaveLength(4);
    expect(objs.some((o) => o.text.startsWith('Not an objective'))).toBe(false);
  });

  it('assigns the right exam from the H3 section', () => {
    expect(objs.filter((o) => o.exam === 'AZ-500')).toHaveLength(3);
    expect(objs.filter((o) => o.exam === 'SC-100')).toHaveLength(1);
  });

  it('assigns unit + unitUrl from the H4 heading', () => {
    const pe = objs.find((o) => o.text.includes('Private Endpoints'))!;
    expect(pe.unit).toBe(2);
    expect(pe.unitUrl).toBe('/units/02/');
  });

  it('tallies per-exam and per-unit counts', () => {
    expect(counts['AZ-500']).toBe(3);
    expect(counts['SC-100']).toBe(1);
    expect(counts.byUnit['1']).toEqual({ 'AZ-500': 2, 'SC-100': 1 });
  });

  it('reports no mismatch when bullets match the declared (count)', () => {
    expect(mismatches).toEqual([]);
  });

  it('gives stable, distinct ids', () => {
    const a = parseObjectives(FIXTURE).objectives as Objective[];
    expect(a[0]!.id).toBe(objs[0]!.id);
    expect(new Set(objs.map((o) => o.id)).size).toBe(objs.length);
    expect(objs[0]!.id).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe('parseObjectives — unit headings that link by file name', () => {
  it('takes the unit number from the label', () => {
    const aliased = FIXTURE.replace(
      /\[\[Unit 2 — Secure Networking & Edge Protection\]\]/,
      '[[02-secure-networking|Unit 2 — Secure Networking & Edge Protection]]',
    );
    const r = parseObjectives(aliased);
    expect(r.mismatches).toEqual([]);
    expect((r.objectives as Objective[]).find((o) => o.text.includes('Private Endpoints'))!.unit).toBe(2);
  });
});

describe('parseObjectives — count drift is detected', () => {
  it('flags a unit whose bullets disagree with its declared (count)', () => {
    const bad = FIXTURE.replace('(2)', '(3)'); // claim 3, only 2 bullets present
    const { mismatches } = parseObjectives(bad);
    expect(mismatches.length).toBeGreaterThan(0);
    expect(mismatches[0]).toContain('Unit 1');
  });
});

describe('extractObjectives — real appendix', () => {
  const r = extractObjectives();
  const counts = r.counts as Counts;

  it('matches the appendix-asserted 32 AZ-500 + 36 SC-100', () => {
    expect(counts['AZ-500']).toBe(EXPECTED['AZ-500']);
    expect(counts['SC-100']).toBe(EXPECTED['SC-100']);
    expect(r.total).toBe(68);
  });

  it('pins the expected counts to the topic map', () => {
    expect(EXPECTED).toEqual({ 'AZ-500': 32, 'SC-100': 36 });
  });

  it('parses cleanly (no per-unit count mismatches)', () => {
    expect(r.mismatches).toEqual([]);
  });

  it('gives each of the 8 units its own objectives', () => {
    expect(Object.keys(counts.byUnit).sort()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });

  it('maps every objective to a real unit (1–8) with a unit URL', () => {
    for (const o of r.objectives as Objective[]) {
      expect(o.unit).toBeGreaterThanOrEqual(1);
      expect(o.unit).toBeLessThanOrEqual(8);
      expect(o.unitUrl).toMatch(/^\/units\/0[1-8]\/$/);
    }
  });
});
