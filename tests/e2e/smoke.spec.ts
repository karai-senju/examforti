import { expect, test, type Page } from '@playwright/test';

async function unlock(page: Page, password: string): Promise<void> {
  await page.getByLabel('Kata sandi').fill(password);
  await page.getByRole('button', { name: 'Buka kunci' }).click();
}

/** Clicks options by their text (the radio/checkbox itself is visually hidden), then checks. */
async function answer(page: Page, ...options: string[]): Promise<void> {
  for (const option of options) await page.getByRole('group').getByText(option, { exact: true }).click();
  await page.getByRole('button', { name: 'Periksa' }).click();
}

test('unlock, practise, keep progress and repeat the wrong set', async ({ page }, testInfo) => {
  await page.route('**/bundle.bin', (route) => route.fulfill({ path: process.env.E2E_BUNDLE! }));
  const shot = (name: string) =>
    page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true, animations: 'disabled' });
  const home = page.getByRole('heading', { name: 'FIXTURE-0.0' });
  const question = (n: number) => page.getByRole('heading', { name: `Soal #${n}`, exact: true });

  await page.goto('./');
  await unlock(page, 'salah');
  await expect(page.getByRole('alert')).toContainText('Kata sandi salah. Coba lagi.');
  await shot('1-wrong-password');

  await unlock(page, 'latihan');
  await expect(home).toBeVisible();
  await shot('2-home');

  await page.getByRole('button', { name: 'Mulai latihan' }).click();
  await expect(question(1)).toBeVisible();
  await answer(page, 'Green');
  await expect(page.getByText('Benar!', { exact: true })).toBeVisible();
  await shot('3-right');
  await page.getByRole('button', { name: 'Berikutnya', exact: true }).click();

  await expect(question(2)).toBeVisible();
  await answer(page, 'Dark squares', 'Circles');
  await expect(page.getByText('Kurang tepat', { exact: true })).toBeVisible();
  await shot('4-wrong');

  await page.reload();
  await unlock(page, 'latihan'); // the password is asked again
  await expect(home).toBeVisible();
  const stats = page.getByRole('group', { name: 'Ringkasan progres' });
  await expect(stats).toContainText('2Terjawab');
  await expect(stats).toContainText('1Benar');
  await shot('5-home-after-reload');

  // The wrong set is question 2 only: a run of one.
  await page.getByRole('button', { name: /Ulangi yang salah/ }).click();
  await expect(question(2)).toBeVisible();
  await expect(page.getByText('Soal 1 dari 1', { exact: true })).toBeVisible();
  await shot('6-wrong-set');
});
