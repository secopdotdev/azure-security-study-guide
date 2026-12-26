import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Helper: answer the current question with key A and advance if Next is visible.
// Returns true if Finish session appeared (last question), false if Next was clicked.
async function answerQuestion(page: import('@playwright/test').Page): Promise<boolean> {
  await page.keyboard.press('A');
  const nextBtn   = page.getByRole('button', { name: 'Next →' });
  const finishBtn = page.getByRole('button', { name: 'Finish session' });
  // Wait for one of the two navigation buttons to become visible.
  await Promise.race([
    nextBtn.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => null),
    finishBtn.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => null),
  ]);
  if (await finishBtn.isVisible()) return true;
  await nextBtn.click();
  return false;
}

// Starts a Study session filtered to AZ-500 (7 questions → fast), then answers
// all questions with key A. Returns when the results screen is visible.
async function runFullStudySession(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/practice/');
  await page.selectOption('#practice-exam-filter', 'AZ-500');
  await page.getByRole('button', { name: 'Start →' }).click();
  await expect(page.locator('.practice-choice')).toHaveCount(4); // Start is async
  // Answer until the Finish button is reached, then click it.
  let done = false;
  while (!done) {
    done = await answerQuestion(page);
  }
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.locator('#practice-results')).toBeVisible();
}

test.describe('practice exam', () => {

  // ── Controls screen ──────────────────────────────────────────────────────

  test('page loads with title and controls screen', async ({ page }) => {
    await page.goto('/practice/');
    await expect(page).toHaveTitle(/Practice.*AZ-500/i);
    await expect(page.locator('#practice-controls')).toBeVisible();
    await expect(page.locator('#practice-session')).toBeHidden();
    await expect(page.locator('#practice-results')).toBeHidden();
  });

  test('three mode tabs render', async ({ page }) => {
    await page.goto('/practice/');
    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveCount(3);
    await expect(tabs.nth(0)).toHaveText('Study');
    await expect(tabs.nth(1)).toHaveText('Timed');
    await expect(tabs.nth(2)).toHaveText('Weak Area');
  });

  test('clicking Timed tab updates aria-selected and description', async ({ page }) => {
    await page.goto('/practice/');
    const timedTab = page.getByRole('tab', { name: 'Timed' });
    await timedTab.click();
    await expect(timedTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#practice-mode-desc')).toContainText('no feedback during');
  });

  test('exam filter has three options', async ({ page }) => {
    await page.goto('/practice/');
    const opts = page.locator('#practice-exam-filter option');
    await expect(opts).toHaveCount(3);
    await expect(opts.nth(0)).toHaveAttribute('value', 'both');
    await expect(opts.nth(1)).toHaveAttribute('value', 'AZ-500');
    await expect(opts.nth(2)).toHaveAttribute('value', 'SC-100');
  });

  // ── Session: question rendering ───────────────────────────────────────────

  test('Start renders first question with stem and 4 choices', async ({ page }) => {
    await page.goto('/practice/');
    await page.selectOption('#practice-exam-filter', 'AZ-500');
    await page.getByRole('button', { name: 'Start →' }).click();
    await expect(page.locator('.practice-choice')).toHaveCount(4); // Start is async
    await expect(page.locator('#practice-session')).toBeVisible();
    await expect(page.locator('#pq-stem')).not.toBeEmpty();
    await expect(page.locator('.practice-choice')).toHaveCount(4);
    await expect(page.locator('#practice-q-num')).toContainText('Question 1');
  });

  test('keyboard A selects choice A and locks all choices', async ({ page }) => {
    await page.goto('/practice/');
    await page.selectOption('#practice-exam-filter', 'AZ-500');
    await page.getByRole('button', { name: 'Start →' }).click();
    await expect(page.locator('.practice-choice')).toHaveCount(4); // Start is async
    await page.keyboard.press('A');
    // The correct choice gains is-correct; at least one button is disabled.
    const choiceA = page.locator('.practice-choice[data-choice="A"]');
    // After answering, at least one choice has a result class.
    const hasResult = await page.locator('.practice-choice.is-correct, .practice-choice.is-wrong').count();
    expect(hasResult).toBeGreaterThan(0);
    // All choices are disabled.
    const choices = page.locator('.practice-choice');
    for (let i = 0; i < 4; i++) {
      await expect(choices.nth(i)).toBeDisabled();
    }
    // Explanation visible in Study mode.
    await expect(page.locator('#practice-explanation')).toBeVisible();
  });

  test('Next button appears after answering and advances to Q2', async ({ page }) => {
    await page.goto('/practice/');
    await page.selectOption('#practice-exam-filter', 'AZ-500');
    await page.getByRole('button', { name: 'Start →' }).click();
    await expect(page.locator('.practice-choice')).toHaveCount(4); // Start is async
    await page.keyboard.press('A');
    const nextBtn = page.getByRole('button', { name: 'Next →' });
    await expect(nextBtn).toBeVisible();
    await nextBtn.click();
    await expect(page.locator('#practice-q-num')).toContainText('Question 2');
  });

  test('last question shows Finish session button instead of Next', async ({ page }) => {
    await page.goto('/practice/');
    await page.selectOption('#practice-exam-filter', 'AZ-500');
    await page.getByRole('button', { name: 'Start →' }).click();
    await expect(page.locator('.practice-choice')).toHaveCount(4); // Start is async
    // Answer through all-but-last, then check finish appears.
    let done = false;
    while (!done) {
      done = await answerQuestion(page);
    }
    await expect(page.getByRole('button', { name: 'Finish session' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next →' })).toBeHidden();
  });

  // ── Results screen ────────────────────────────────────────────────────────

  test('Finish session shows score percentage, domain bars, and question review', async ({ page }) => {
    await runFullStudySession(page);
    await expect(page.locator('#results-score-pct')).toContainText('%');
    await expect(page.locator('#results-domains')).not.toBeEmpty();
    await expect(page.locator('#practice-results')).toContainText('Question review');
  });

  test('New session button returns to controls screen', async ({ page }) => {
    await runFullStudySession(page);
    await page.getByRole('button', { name: 'New session' }).click();
    await expect(page.locator('#practice-controls')).toBeVisible();
    await expect(page.locator('#practice-results')).toBeHidden();
  });

  // ── Crosslinks ────────────────────────────────────────────────────────────

  test('review empty state links to /practice/', async ({ page }) => {
    await page.goto('/review/');
    await expect(page.locator('.review-empty a[href="/practice/"]')).toBeVisible();
  });

  test('practice results screen links to /objectives/', async ({ page }) => {
    await runFullStudySession(page);
    await expect(page.locator('#practice-results a[href="/objectives/"]')).toBeVisible();
  });

  // ── Accessibility ─────────────────────────────────────────────────────────

  test('no critical/serious a11y violations on controls screen', async ({ page }) => {
    await page.goto('/practice/');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
    expect(serious).toEqual([]);
  });

  test('no critical/serious a11y violations on question screen', async ({ page }) => {
    await page.goto('/practice/');
    await page.selectOption('#practice-exam-filter', 'AZ-500');
    await page.getByRole('button', { name: 'Start →' }).click();
        await expect(page.locator('.practice-choice')).toHaveCount(4);
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
    expect(serious).toEqual([]);
  });
});
