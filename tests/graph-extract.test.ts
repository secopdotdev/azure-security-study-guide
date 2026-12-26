import { describe, it, expect } from 'vitest';
import { buildGraph, dedupeEdges, studyOrderEdges } from '../src/scripts/graph-extract.mjs';

describe('dedupeEdges', () => {
  it('removes exact duplicates but keeps distinct kinds', () => {
    const out = dedupeEdges([
      { source: 'a', target: 'b', kind: 'wikilink' },
      { source: 'a', target: 'b', kind: 'wikilink' },
      { source: 'a', target: 'b', kind: 'study-order' },
      { source: 'b', target: 'a', kind: 'wikilink' },
    ]);
    expect(out).toHaveLength(3);
  });
});

describe('studyOrderEdges', () => {
  const nodes = [
    { id: 'u3', unit: 3, tier: 'full' },
    { id: 'u1', unit: 1, tier: 'full' },
    { id: 'u2', unit: 2, tier: 'full' },
    { id: 'cheat', unit: null, tier: 'cheat' },
  ];

  it('chains the full-guide units in ascending order, ignoring non-units', () => {
    const edges = studyOrderEdges(nodes);
    expect(edges).toEqual([
      { source: 'u1', target: 'u2', kind: 'study-order' },
      { source: 'u2', target: 'u3', kind: 'study-order' },
    ]);
  });

  it('returns nothing for a single unit', () => {
    expect(studyOrderEdges([{ id: 'u1', unit: 1, tier: 'full' }])).toEqual([]);
  });
});

interface GNode { id: string; tier: string; unit: number | null }
interface GEdge { source: string; target: string; kind: string }

describe('buildGraph — real vault', () => {
  const g = buildGraph();
  const gNodes = g.nodes as GNode[];
  const gEdges = g.edges as GEdge[];

  it('emits one node per vault note', () => {
    expect(g.nodes.length).toBe(g.counts.nodes);
    expect(g.nodes.length).toBeGreaterThanOrEqual(12); // hub + 8 units + 3 tiers
  });

  it('chains exactly 7 study-order edges across the 8 units', () => {
    expect(g.counts.studyOrderEdges).toBe(7);
  });

  it('finds real wikilink edges between distinct notes', () => {
    expect(g.counts.wikilinkEdges).toBeGreaterThan(0);
  });

  it('contains no self-loops', () => {
    expect(gEdges.every((e) => e.source !== e.target)).toBe(true);
  });

  it('every edge endpoint resolves to a real node', () => {
    const ids = new Set(gNodes.map((n) => n.id));
    for (const e of gEdges) {
      expect(ids.has(e.source), `source ${e.source}`).toBe(true);
      expect(ids.has(e.target), `target ${e.target}`).toBe(true);
    }
  });
});
