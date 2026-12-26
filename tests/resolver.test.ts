import { describe, it, expect } from 'vitest';
import { notes, resolveLink } from '../src/lib/vault.mjs';
import { auditLinks } from '../src/scripts/link-audit.mjs';

describe('vault IA model', () => {
  it('discovers the full vault (8 unit nodes + hub + cheat + high-roi + appendix)', () => {
    expect(notes.length).toBe(12);
    expect(notes.filter((n: any) => n.tier === 'full').length).toBe(8);
    expect(notes.filter((n: any) => n.tier === 'hub').length).toBe(1);
    expect(notes.filter((n: any) => n.tier === 'cheat').length).toBe(1);
    expect(notes.filter((n: any) => n.tier === 'high-roi').length).toBe(1);
    expect(notes.filter((n: any) => n.tier === 'appendix').length).toBe(1);
  });

  it('maps the 8 full-guide files to /units/NN/ in order', () => {
    const units = notes.filter((n: any) => n.tier === 'full').map((n: any) => n.url);
    expect(units).toEqual(['/units/01/', '/units/02/', '/units/03/', '/units/04/', '/units/05/', '/units/06/', '/units/07/', '/units/08/']);
  });
});

describe('wikilink resolver', () => {
  it('resolves by exact filename', () => {
    expect(resolveLink('99-Appendix', '', undefined)).toMatchObject({ found: true, url: '/appendix/' });
  });

  it('resolves by filename without the numeric prefix', () => {
    expect(resolveLink('Cheat-Sheet', '', undefined)).toMatchObject({ found: true, url: '/cheat/' });
  });

  it('resolves a heading anchor against the target note', () => {
    const r = resolveLink('01-Cheat-Sheet', '1 Identity, Access & Privileged Access', undefined);
    expect(r.found).toBe(true);
    expect(r.url).toMatch(/^\/cheat\/#/);
  });

  it('resolves cross-unit links by frontmatter alias', () => {
    // The identity full-guide declares this alias; the vault links to it this way.
    const r = resolveLink('Identity Access & Privileged Access — Full Guide', '', undefined);
    expect(r).toMatchObject({ found: true, url: '/units/01/' });
  });

  it('resolves same-document heading links ([[#Heading|label]])', () => {
    const note = notes.find((n: any) => n.tier === 'full');
    const r = resolveLink('', 'Hybrid identity sync', note);
    expect(r.found).toBe(true);
    expect(r.url).toBe(`${note!.url}#hybrid-identity-sync`);
  });

  it('reports a genuinely missing target as unresolved (never invents one)', () => {
    expect(resolveLink('This Note Does Not Exist At All', '', undefined).found).toBe(false);
  });
});

describe('link audit (build-time report)', () => {
  const report = auditLinks();

  it('parses a substantial number of wikilinks and resolves the large majority', () => {
    expect(report.total).toBeGreaterThan(350);
    expect(report.resolved).toBeGreaterThan(300);
    expect(report.resolved / report.total).toBeGreaterThan(0.75);
  });

  it('has no unresolved wiki link anywhere in the vault', () => {
    expect(report.bySource).toEqual({});
    expect(report.unresolved).toBe(0);
  });
});
