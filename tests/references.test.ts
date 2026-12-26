import { describe, it, expect } from 'vitest';
import { references } from '../src/data/references.mjs';
import { auditReferences } from '../src/scripts/references-audit.mjs';

describe('references data shape', () => {
  it('exposes all 8 unit keys', () => {
    const keys = Object.keys(references.units);
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8']) {
      expect(keys).toContain(k);
    }
  });

  it('each unit has at least 3 references', () => {
    for (const [k, refs] of Object.entries(references.units)) {
      expect((refs as any[]).length, `unit ${k} has < 3 refs`).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('auditReferences — real data', () => {
  const result = auditReferences();

  it('has at least 30 total references', () => {
    expect(result.total).toBeGreaterThanOrEqual(30);
  });

  it('every URL is host-allowlisted (offAllowlist === 0)', () => {
    expect(result.offAllowlist).toBe(0);
  });

  it('allowed + offAllowlist === total', () => {
    expect(result.allowed + result.offAllowlist).toBe(result.total);
  });
});

describe('auditReferences — fixture with bad entries', () => {
  /** @type {import('../src/data/references.mjs').References} */
  const fixture = {
    global: [
      {
        title: 'Good global ref',
        url: 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-500',
        source: 'Microsoft Learn',
      },
      {
        title: 'Off-allowlist host',
        url: 'https://evil.example.com/x',
        source: 'Microsoft Learn',
      },
      {
        title: 'Malformed URL',
        url: 'not-a-url',
        source: 'Microsoft Learn',
      },
    ],
    units: {},
  };

  const result = auditReferences(fixture as any);

  it('catches the off-allowlist host as bad', () => {
    const offAllowlist = result.bad.find((b: any) => b.url === 'https://evil.example.com/x');
    expect(offAllowlist).toBeDefined();
    expect(offAllowlist!.host).toBe('evil.example.com');
  });

  it('catches the malformed URL as bad', () => {
    const malformed = result.bad.find((b: any) => b.url === 'not-a-url');
    expect(malformed).toBeDefined();
    expect(malformed!.host).toBe('');
  });

  it('counts both bad entries in offAllowlist', () => {
    expect(result.offAllowlist).toBe(2);
    expect(result.bad.length).toBe(2);
  });

  it('counts the one good ref as allowed', () => {
    expect(result.allowed).toBe(1);
    expect(result.total).toBe(3);
  });
});
