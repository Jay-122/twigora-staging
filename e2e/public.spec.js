// Public (signed-out) E2E for the Twigora staging link.
// No production, no spend, no account creation. The optional QA login
// test only runs when QA_EMAIL / QA_PASSWORD secrets already exist;
// their values are never logged.
const { test, expect } = require('@playwright/test');

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/favicon/i.test(msg.text())) {
      errors.push('console: ' + msg.text());
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 500) errors.push('http ' + res.status() + ': ' + res.url());
  });
  return errors;
}

async function expectNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow, 'page should not scroll horizontally').toBeLessThanOrEqual(1);
}

test.describe('Twigora public link', () => {
  test('home shows the sign-in gate without errors', async ({ page }) => {
    const errors = collectErrors(page);
    const response = await page.goto('/');
    expect(response, 'home should respond').toBeTruthy();
    expect(response.ok(), 'home should return 2xx').toBeTruthy();
    await expect(page).toHaveTitle(/Twigora/i);
    await expect(page.getByRole('heading', { name: /twigora/i })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Continue with Google/i })
    ).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Privacy' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Terms' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Refunds' })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expect(errors, 'no page/console/5xx errors on home').toEqual([]);
  });

  test('sign-in button validates email and password length', async ({ page }) => {
    await page.goto('/');
    const signIn = page.getByRole('button', { name: 'Sign in', exact: true });
    await expect(signIn).toBeDisabled();
    await page.getByLabel('Email').fill('qa@example.com');
    await page.getByLabel('Password').fill('short');
    await expect(signIn).toBeDisabled();
    await page.getByLabel('Password').fill('long-enough');
    await expect(signIn).toBeEnabled();
    // Intentionally not submitted: no fake login attempts in CI.
  });

  test('can toggle between sign-in and create-account modes', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('button', { name: /New here\? Create account/i })
      .click();
    await expect(
      page.getByRole('button', { name: 'Create account', exact: true })
    ).toBeVisible();
    await page
      .getByRole('button', { name: /Already have an account\? Sign in/i })
      .click();
    await expect(
      page.getByRole('button', { name: 'Sign in', exact: true })
    ).toBeVisible();
  });

  const legalPages = [
    ['/privacy', 'Privacy Policy'],
    ['/terms', 'Terms of Use'],
    ['/refund', 'Refund Policy'],
  ];
  for (const [path, heading] of legalPages) {
    test('legal page ' + path + ' loads', async ({ page }) => {
      const errors = collectErrors(page);
      const response = await page.goto(path);
      expect(response.ok(), path + ' should return 2xx').toBeTruthy();
      await expect(
        page.getByRole('heading', { name: heading, level: 1 })
      ).toBeVisible();
      await expect(page.getByText(/Last updated:/)).toBeVisible();
      await expectNoHorizontalOverflow(page);
      expect(errors, 'no page/console/5xx errors on ' + path).toEqual([]);
    });
  }

  test('policy links navigate between legal pages and home', async ({ page }) => {
    await page.goto('/privacy');
    await page.getByRole('link', { name: 'Terms of Use' }).click();
    await expect(page).toHaveURL(/\/terms$/);
    await expect(
      page.getByRole('heading', { name: 'Terms of Use', level: 1 })
    ).toBeVisible();
    await page.getByRole('link', { name: 'Refund Policy' }).click();
    await expect(page).toHaveURL(/\/refund$/);
    await page.getByRole('link', { name: 'Open Twigora' }).click();
    await expect(page.getByLabel('Email')).toBeVisible();
  });

  test('unknown route falls back to the app shell', async ({ page }) => {
    const response = await page.goto('/e2e-unknown-route');
    expect(response.ok()).toBeTruthy();
    await expect(page.getByRole('heading', { name: /twigora/i })).toBeVisible();
  });

  test('QA account can sign in (only when QA secrets exist)', async ({ page }) => {
    test.skip(
      !process.env.QA_EMAIL || !process.env.QA_PASSWORD,
      'QA_EMAIL / QA_PASSWORD secrets not configured'
    );
    await page.goto('/');
    await page.getByLabel('Email').fill(process.env.QA_EMAIL);
    await page.getByLabel('Password').fill(process.env.QA_PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByLabel('Password')).toBeHidden({ timeout: 20_000 });
  });
});
