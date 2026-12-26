# Azure security study guide: AZ-500 and SC-100

A static study site built from one set of Markdown notes that covers both exams together: AZ-500
asks you to operate a control, SC-100 to design and evaluate it.

> This is an unofficial guide. It is not affiliated with or endorsed by Microsoft. It contains no
> real exam questions.

> **AZ-500 was retired on 31 August 2026.** The notes on its topics are still useful background and
> are the operational half of this guide, but you can no longer sit that exam. Check
> [Microsoft Learn](https://learn.microsoft.com/credentials/) for current exams and objectives.

The exam topic titles in this guide are our own summaries. For Microsoft's official objective lists,
read the study guides for
[AZ-500](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-500) and
[SC-100](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/sc-100).

## What is in it

- Notes in three depths: cheat sheet, short explanations with worked scenarios, and a full guide of
  8 units, plus an appendix that maps each exam topic to a unit.
- Full-text search, progress tracking, highlights and notes, a concept map, a topic checklist,
  a small timed practice set and spaced-repetition flashcards.
- No account and no backend: your progress stays in your browser.

Flashcards are never generated for you. The deck is empty until you add `==highlights==` or
`> [!card]` callouts to the notes.

## Run it

Node.js 22.23.4 or later.

```bash
git clone https://github.com/secopdotdev/azure-security-study-guide.git
cd azure-security-study-guide
npm ci
npm run dev        # http://localhost:4321
```

Static build:

```bash
npm run build      # output in dist/
npm run preview
```

Before you host it, set your own address in `astro.config.mjs` (`site`) and `public/robots.txt`.
If you publish the built site, include the licence notices of the bundled fonts and libraries.

## Develop

| Command | What it does |
|---|---|
| `npm run test:unit` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright; builds the site; run `npx playwright install chromium` once first) |
| `npm run check` | Type check |
| `npm run audit:links` | Unresolved wiki links |

The notes in `obsidian/` are the source; edit them, not the generated files.

## Licence

Code: [MIT](LICENSE). Notes and practice questions: [CC BY-NC 4.0](LICENSE-CONTENT.md).
