import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('reading platform', () => {
  test('hub renders and the rail links to all 8 units + tiers', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.rail')).toBeVisible();
    // 12 content links (hub + 8 units + cheat + high-roi + appendix); the
    // Flashcards link is an app tool (data-noprogress), counted separately.
    await expect(page.locator('.rail-link:not([data-noprogress])')).toHaveCount(12);
    await expect(page.locator('a.rail-link[href="/units/08/"]')).toBeVisible(); // capstone-strategy node
    await expect(page.locator('a.rail-link[data-noprogress][href="/dashboard/"]')).toBeVisible(); // Dashboard
    await expect(page.locator('a.rail-link[data-noprogress][href="/review/"]')).toBeVisible(); // Flashcards
    await expect(page.locator('a.rail-link[data-noprogress][href="/my-notes/"]')).toBeVisible(); // My Notes
    await expect(page.locator('a.rail-link[data-noprogress][href="/map/"]')).toBeVisible(); // Concept Map
    await expect(page.locator('a.rail-link[data-noprogress][href="/objectives/"]')).toBeVisible(); // Exam Coverage
    await expect(page.locator('a.rail-link[data-noprogress][href="/practice/"]')).toBeVisible(); // Practice Exam
  });

  test('wikilinks are resolved to real internal anchors, not raw [[ ]]', async ({ page }) => {
    await page.goto('/units/01/');
    await expect(page.locator('a.wikilink').first()).toBeVisible();
    const body = await page.locator('article.prose').innerText();
    expect(body).not.toContain('[['); // every wikilink was transformed
    // a resolved cross-tier link points at a real route
    await expect(page.locator('a.wikilink[href^="/cheat/#"]').first()).toHaveCount(1);
  });

  test('callouts and tables render', async ({ page }) => {
    await page.goto('/units/01/');
    await expect(page.locator('aside.callout').first()).toBeVisible();
    await expect(page.locator('article.prose table').first()).toBeVisible();
  });

  test('full-text search opens and returns results', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /search/i }).click();
    const dialog = page.locator('#search-dialog');
    await expect(dialog).toBeVisible();
    // Wait for Pagefind's UI to initialize (lazy-loaded JS + WASM) before typing.
    const input = dialog.locator('.pagefind-ui__search-input');
    await expect(input).toBeVisible({ timeout: 15_000 });
    await input.fill('Conditional Access');
    // First query cold-loads the WASM index; give it room.
    await expect(dialog.locator('.pagefind-ui__result').first()).toBeVisible({ timeout: 20_000 });
  });

  test('progress: marking a unit read persists and flags the rail', async ({ page }) => {
    await page.goto('/units/02/');
    const btn = page.locator('#mark-read');
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('#mark-read')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('a.rail-link[href="/units/02/"]')).toHaveClass(/is-read/);
  });

  test('references panel renders on a unit page with external doc links', async ({ page }) => {
    await page.goto('/units/01/');
    const panel = page.locator('aside.references');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('link').first()).toHaveAttribute('href', /learn\.microsoft\.com/);
    await expect(panel.getByRole('link').first()).toHaveAttribute('rel', /noopener/);
  });

  test('review page shows the empty-state with both authoring conventions', async ({ page }) => {
    await page.goto('/review/');
    const empty = page.locator('.review-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('==highlight==');
    await expect(empty).toContainText('[!card]');
  });

  test('highlighting text persists, re-anchors on reload, and appears in My Notes', async ({ page }) => {
    await page.goto('/units/01/');

    // Programmatically select a span of prose, then signal the island as a real
    // mouseup would (the island reads window.getSelection() on article mouseup).
    const selected = await page.evaluate(() => {
      const article = document.querySelector('article.prose')!;
      const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
      let node: Text | null = null;
      let n: Node | null;
      while ((n = walker.nextNode())) {
        if ((n as Text).data.trim().length > 24) { node = n as Text; break; }
      }
      if (!node) return '';
      const start = node.data.search(/\S/);
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, Math.min(node.data.length, start + 16));
      const sel = window.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
      article.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      return range.toString();
    });
    expect(selected.length).toBeGreaterThan(4);

    // Toolbar appears; choose a color to commit the highlight.
    await expect(page.locator('#hl-toolbar')).toBeVisible();
    await page.locator('#hl-toolbar .hl-swatch[data-color="green"]').click();
    const mark = page.locator('mark.hl[data-color="green"]');
    await expect(mark.first()).toBeVisible();

    // Re-anchors after a full reload (state is IndexedDB, anchored by quote).
    await page.reload();
    await expect(page.locator('mark.hl[data-color="green"]').first()).toBeVisible({ timeout: 10_000 });

    // Surfaces in the My Notes aggregation.
    await page.goto('/my-notes/');
    await expect(page.locator('.mn-item').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.mn-quote').first()).toContainText(selected.trim().slice(0, 8));
  });

  test('concept map renders the graph canvas and a navigable node index', async ({ page }) => {
    await page.goto('/map/');
    // Cytoscape lazy-loads and renders into a <canvas> inside #cy.
    await expect(page.locator('#cy canvas').first()).toBeVisible({ timeout: 15_000 });
    // The accessible fallback index lists every node as a real link.
    const links = page.locator('.map-index-link');
    await expect(links).toHaveCount(12);
    await expect(links.first()).toHaveAttribute('href', /^\//);
    // The index link is a real navigation path (keyboard/SR users).
    await links.filter({ hasText: /Cheat Sheet/ }).click();
    await expect(page).toHaveURL(/\/cheat\/$/);
  });

  test('concept map: tapping a node fires the navigate handler to its note', async ({ page }) => {
    // Drives the real cy.on('tap','node') handler via the node's tap event and
    // asserts it navigates to that exact node's URL. (Canvas pixel hit-testing is
    // cytoscape's own code, not ours — and is non-deterministic in a force layout;
    // here we verify *our* handler maps a node tap to the right navigation.)
    await page.goto('/map/');
    await expect(page.locator('#cy canvas').first()).toBeVisible({ timeout: 15_000 });

    const url = await page.evaluate(() => {
      type Cy = import('cytoscape').Core;
      type Node = import('cytoscape').NodeSingular;
      const cy = (window as unknown as { __cy?: Cy }).__cy!;
      const node = cy.nodes().filter((n: Node) => n.data('url') === '/units/04/')[0]!;
      return node.data('url') as string;
    });

    await page.evaluate((u) => {
      type Cy = import('cytoscape').Core;
      type Node = import('cytoscape').NodeSingular;
      const cy = (window as unknown as { __cy?: Cy }).__cy!;
      cy.nodes().filter((n: Node) => n.data('url') === u)[0]!.emit('tap');
    }, url).catch(() => {}); // navigation may tear down the execution context

    await expect(page).toHaveURL(new RegExp(url.replace(/\//g, '\\/') + '$'), { timeout: 10_000 });
  });

  test('no critical/serious accessibility violations on the Concept Map page', async ({ page }) => {
    await page.goto('/map/');
    await expect(page.locator('#cy canvas').first()).toBeVisible({ timeout: 15_000 });
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
    expect(serious).toEqual([]);
  });

  test('highlight spanning inline bold elements wraps every node and re-anchors the full quote', async ({ page }) => {
    // The vault is bold-saturated; a real selection crosses <strong> boundaries,
    // exercising wrap()'s multi-text-node path (one <mark> per spanned node).
    await page.goto('/units/01/');
    const selected = await page.evaluate(() => {
      const article = document.querySelector('article.prose')!;
      // Find a <strong> with text-node siblings on both sides (plain → bold → plain).
      for (const strong of Array.from(article.querySelectorAll('p strong'))) {
        const prev = strong.previousSibling;
        const next = strong.nextSibling;
        if (
          prev?.nodeType === Node.TEXT_NODE && next?.nodeType === Node.TEXT_NODE &&
          (prev as Text).data.trim().length > 5 && (next as Text).data.trim().length > 5 &&
          (strong.textContent ?? '').length > 2
        ) {
          const range = document.createRange();
          range.setStart(prev as Text, Math.max(0, (prev as Text).data.length - 5));
          range.setEnd(next as Text, 5);
          const sel = window.getSelection()!;
          sel.removeAllRanges();
          sel.addRange(range);
          article.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          return range.toString();
        }
      }
      return '';
    });
    expect(selected.length, 'found a selection crossing a <strong>').toBeGreaterThan(8);

    await expect(page.locator('#hl-toolbar')).toBeVisible();
    await page.locator('#hl-toolbar .hl-swatch[data-color="blue"]').click();
    // Multi-node selection → more than one <mark> piece, all sharing the id.
    const marks = page.locator('mark.hl[data-color="blue"]');
    await expect(marks.first()).toBeVisible();
    expect(await marks.count(), 'spans multiple text nodes').toBeGreaterThan(1);
    const ids = await marks.evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLElement).dataset.id))]);
    expect(ids).toHaveLength(1); // one logical highlight

    await page.reload();
    await expect(page.locator('mark.hl[data-color="blue"]').first()).toBeVisible({ timeout: 10_000 });

    // My Notes stores the FULL quote (plain + bold + plain), not a fragment.
    await page.goto('/my-notes/');
    await expect(page.locator('.mn-quote').first()).toHaveText(selected, { timeout: 10_000 });
  });

  test('no critical/serious accessibility violations on the My Notes page', async ({ page }) => {
    await page.goto('/my-notes/');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
    expect(serious).toEqual([]);
  });

  test('exam coverage: renders all 68 topics and a rating persists', async ({ page }) => {
    await page.goto('/objectives/');
    // The full authored objective map renders as semantic list items.
    await expect(page.locator('.obj-item')).toHaveCount(68);

    const first = page.locator('.obj-item').first();
    const id = await first.getAttribute('data-id');
    await first.locator('.obj-btn[data-status="confident"]').click();
    await expect(first).toHaveAttribute('data-status', 'confident');
    // The exam coverage summary reflects the rating.
    await expect(page.locator('[data-num="AZ-500"]')).toContainText(/[1-9]\d* confident/);

    // Persists across reload (IndexedDB).
    await page.reload();
    const same = page.locator(`.obj-item[data-id="${id}"]`);
    await expect(same).toHaveAttribute('data-status', 'confident', { timeout: 10_000 });
  });

  test('no critical/serious accessibility violations on the Exam Coverage page', async ({ page }) => {
    test.slow();
    await page.goto('/objectives/');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
    expect(serious).toEqual([]);
  });

  test('registers a service worker and exposes the web manifest', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1f4e8c');

    const manifest = await (await page.request.get('/manifest.webmanifest')).json();
    expect(manifest.name).toContain('AZ-500');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);

    const active = await page.evaluate(() =>
      Promise.race([
        navigator.serviceWorker.ready.then((r) => !!r.active),
        new Promise<boolean>((res) => setTimeout(() => res(false), 12_000)),
      ]),
    );
    expect(active).toBe(true);
  });

  test('serves a precached page offline once the worker is active', async ({ page, context }) => {
    await page.goto('/units/03/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    const title = await page.locator('h1.page-title').textContent();
    // The install handler precaches (allSettled) before activation, so by "ready"
    // the unit page + its hashed assets are cached. Verify a true offline reload.
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('h1.page-title')).toHaveText(title ?? '');
    await context.setOffline(false);
  });

  test('no critical/serious accessibility violations on a unit page (with references panel)', async ({ page }) => {
    await page.goto('/units/01/');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
    expect(serious).toEqual([]);
  });

  test('no critical/serious accessibility violations on the review page', async ({ page }) => {
    await page.goto('/review/');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
    expect(serious).toEqual([]);
  });

  test('dashboard: renders 3 coverage rings and 8 unit squares', async ({ page }) => {
    await page.goto('/dashboard/');
    await expect(page.locator('h1.page-title')).toHaveText('Study Dashboard');
    await expect(page.locator('.dash-ring-wrap')).toHaveCount(3);
    // Unit grid is JS-rendered; wait for it to populate.
    await expect(page.locator('.dash-unit-sq')).toHaveCount(8, { timeout: 10_000 });
    // Objective gap lines render for both exams.
    await expect(page.locator('[data-gap="AZ-500"]')).toContainText('AZ-500', { timeout: 10_000 });
    await expect(page.locator('[data-gap="SC-100"]')).toContainText('SC-100', { timeout: 10_000 });
  });

  test('dashboard: objective rating from /objectives/ is reflected in rings', async ({ page }) => {
    // Rate an AZ-500 objective as confident on the objectives page.
    await page.goto('/objectives/');
    await page.locator('.obj-item[data-exam="AZ-500"]').first()
      .locator('.obj-btn[data-status="confident"]').click();

    // Dashboard should show non-zero AZ-500 ring.
    await page.goto('/dashboard/');
    await expect(page.locator('[data-frac="az500"]')).not.toHaveText('0 / 32', { timeout: 10_000 });
  });

  test('mobile: hamburger opens and closes the nav drawer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/units/01/');
    const hamburger = page.locator('#btn-hamburger');
    await expect(hamburger).toBeVisible();
    // Drawer starts hidden.
    await expect(page.locator('.rail')).not.toBeVisible();
    // Open.
    await hamburger.click();
    await expect(page.locator('.rail')).toBeVisible();
    // Close via Escape (overlay click-area is partially covered by the drawer).
    await page.keyboard.press('Escape');
    await expect(page.locator('.rail')).not.toBeVisible();
  });

  test('no critical/serious accessibility violations on the Dashboard page', async ({ page }) => {
    await page.goto('/dashboard/');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
    expect(serious).toEqual([]);
  });
});
