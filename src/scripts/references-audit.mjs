// Build-time references audit — checks every URL in the references panel
// against an allowlist of trusted hostnames.  Deterministic and independent
// of Astro's build realm so it can run in CI and Vitest.
// Mirrors the structure of src/scripts/link-audit.mjs.

import { references, ALLOWED_HOSTS } from '../data/references.mjs';

/**
 * @typedef {Object} BadRef
 * @property {string} title   Ref title
 * @property {string} url     The problematic URL
 * @property {string} host    Parsed host (or '' when URL is malformed)
 * @property {string} unit    Unit key or 'global'
 */

/**
 * @typedef {Object} AuditResult
 * @property {number}   total          Total URLs examined
 * @property {number}   allowed        URLs whose host is in ALLOWED_HOSTS
 * @property {number}   offAllowlist   URLs whose host is absent or unparseable
 * @property {BadRef[]} bad            Detail records for every off-allowlist entry
 */

/**
 * Flatten global + per-unit references and check every URL's host against
 * ALLOWED_HOSTS.  Malformed URLs (URL constructor throws) are also counted as
 * bad with host=''.
 *
 * @param {import('../data/references.mjs').References} [refs]
 * @returns {AuditResult}
 */
export function auditReferences(refs = references) {
  let total = 0;
  let allowed = 0;
  /** @type {BadRef[]} */
  const bad = [];

  /**
   * @param {import('../data/references.mjs').Ref} ref
   * @param {string} unit
   */
  function check(ref, unit) {
    total++;
    let host = '';
    try {
      host = new URL(ref.url).host;
    } catch {
      bad.push({ title: ref.title, url: ref.url, host: '', unit });
      return;
    }
    if (ALLOWED_HOSTS.has(host)) {
      allowed++;
    } else {
      bad.push({ title: ref.title, url: ref.url, host, unit });
    }
  }

  for (const ref of refs.global) {
    check(ref, 'global');
  }
  for (const [unitKey, unitRefs] of Object.entries(refs.units)) {
    for (const ref of unitRefs) {
      check(ref, unitKey);
    }
  }

  return { total, allowed, offAllowlist: bad.length, bad };
}

// CLI: `node src/scripts/references-audit.mjs [--strict]`
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('references-audit.mjs')) {
  const r = auditReferences();
  const msg = `references: ${r.allowed}/${r.total} host-allowed`;
  if (r.bad.length > 0) {
    console.warn(`  ⚠ ${msg}`);
    console.warn('  Off-allowlist entries:');
    for (const b of r.bad) {
      console.warn(`    [${b.unit}] ${b.title} — ${b.url} (host: ${b.host || '<malformed>'})`);
    }
  } else {
    console.log(`  ✓ ${msg}`);
  }
  if (process.argv.includes('--strict') && r.bad.length > 0) process.exit(1);
}
