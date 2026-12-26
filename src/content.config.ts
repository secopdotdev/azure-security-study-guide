import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// The immutable Obsidian vault is the single source of truth. Read-only; ids are
// kept identical to the file path (sans extension) so they line up with the
// build-time model in src/lib/vault.mjs.
const vault = defineCollection({
  loader: glob({
    pattern: '**/[^._]*.md',
    base: './obsidian',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  // Unknown frontmatter keys are stripped (not an error) — the vault is the
  // source of truth and may carry extra keys we don't model here.
  schema: z.object({
    title: z.string().optional(),
    tier: z.string().optional(),
    tags: z.array(z.string()).optional(),
    aliases: z.array(z.string()).optional(),
  }),
});

export const collections = { vault };
