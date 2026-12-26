// remark plugin: Obsidian-flavored markdown -> standard mdast.
//  - [[wikilinks]] (with #heading and |label) resolved against the vault alias
//    index; unresolved ones recorded to the link report and rendered as a
//    visibly-broken span (never dropped, never silently rewritten).
//  - > [!callouts]  -> <aside class="callout callout-<type>"> with a title.
//  - ==highlights== -> <mark>.

import { visit, SKIP } from 'unist-util-visit';
import { notes, resolveLink } from './vault.mjs';

const WIKILINK = /\[\[([^\]]+?)\]\]/g;
const HIGHLIGHT = /==([^=]+?)==/g;
const CALLOUT = /^\s*\[!(\w+)\]([+-])?\s*(.*)$/;

function currentNote(file) {
  if (!file) return undefined;
  const norm = String(file).replace(/\\/g, '/');
  return notes.find((n) => n.file.replace(/\\/g, '/') === norm);
}

/** Split "target#heading|label" into parts. */
function parseTarget(inner) {
  let label = '';
  let rest = inner;
  const pipe = rest.indexOf('|');
  if (pipe !== -1) { label = rest.slice(pipe + 1).trim(); rest = rest.slice(0, pipe); }
  let heading = '';
  const hash = rest.indexOf('#');
  if (hash !== -1) { heading = rest.slice(hash + 1).trim(); rest = rest.slice(0, hash); }
  return { target: rest.trim(), heading, label };
}

/** Tokenize a text value into mdast nodes, resolving wikilinks + highlights. */
function tokenize(value, note) {
  /** @type {any[]} */
  const nodes = [];
  let last = 0;
  // Combined scan: find the earliest of either pattern at each step.
  const matches = [];
  for (const m of value.matchAll(WIKILINK)) matches.push({ kind: 'wiki', index: m.index ?? 0, len: m[0].length, inner: m[1] });
  for (const m of value.matchAll(HIGHLIGHT)) matches.push({ kind: 'mark', index: m.index ?? 0, len: m[0].length, inner: m[1] });
  matches.sort((a, b) => a.index - b.index);
  // Drop overlapping matches (wiki wins).
  const clean = [];
  let cursor = -1;
  for (const m of matches) { if (m.index >= cursor) { clean.push(m); cursor = m.index + m.len; } }

  for (const m of clean) {
    if (m.index > last) nodes.push({ type: 'text', value: value.slice(last, m.index) });
    if (m.kind === 'mark') {
      nodes.push({ type: 'emphasis', data: { hName: 'mark' }, children: [{ type: 'text', value: m.inner }] });
    } else {
      const { target, heading, label } = parseTarget(m.inner);
      const text = label || (heading && !target ? heading : target);
      const res = resolveLink(target, heading, note);
      if (res.found && res.url) {
        nodes.push({
          type: 'link', url: res.url,
          data: { hProperties: { className: ['wikilink'], ...(res.note ? { 'data-tier': res.note.tier } : {}) } },
          children: [{ type: 'text', value: text }],
        });
      } else {
        nodes.push({
          type: 'emphasis',
          data: { hName: 'span', hProperties: { className: ['wikilink', 'wikilink-broken'], title: `unresolved wikilink: [[${m.inner}]]` } },
          children: [{ type: 'text', value: text }],
        });
      }
    }
    last = m.index + m.len;
  }
  if (last < value.length) nodes.push({ type: 'text', value: value.slice(last) });
  return nodes;
}

export function remarkObsidian() {
  return (tree, file) => {
    const note = currentNote(file?.history?.[0] ?? file?.path);

    // 1) Callouts: blockquote whose first paragraph starts with [!type].
    visit(tree, 'blockquote', (node) => {
      const first = node.children?.[0];
      if (!first || first.type !== 'paragraph') return;
      const firstText = first.children?.[0];
      if (!firstText || firstText.type !== 'text') return;
      const lines = firstText.value.split('\n');
      const m = CALLOUT.exec(lines[0] ?? '');
      if (!m) return;
      const type = m[1].toLowerCase();
      const titleText = (m[3] || '').trim();
      // Strip the marker line from the first text node (keep any inline body).
      firstText.value = lines.slice(1).join('\n');
      if (firstText.value === '' && first.children.length === 1) node.children.shift();
      node.data = node.data || {};
      node.data.hName = 'aside';
      node.data.hProperties = { className: ['callout', `callout-${type}`], 'data-callout': type };
      const label = titleText || type.charAt(0).toUpperCase() + type.slice(1);
      node.children.unshift({
        type: 'paragraph',
        data: { hProperties: { className: ['callout-title'] } },
        children: [{ type: 'text', value: label }],
      });
    });

    // 2) Wikilinks + highlights inside text nodes.
    visit(tree, 'text', (textNode, index, parent) => {
      if (index === undefined || !parent) return;
      if (parent.type === 'link') return; // don't rewrite inside an existing link
      if (!WIKILINK.test(textNode.value) && !HIGHLIGHT.test(textNode.value)) return;
      WIKILINK.lastIndex = 0; HIGHLIGHT.lastIndex = 0;
      const replacement = tokenize(textNode.value, note);
      if (replacement.length === 1 && replacement[0].type === 'text') return;
      parent.children.splice(index, 1, ...replacement);
      return [SKIP, index + replacement.length];
    });
  };
}
