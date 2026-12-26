// Focus after moving between questions, the question grid and the run summary (issue #13).
import { expect, test } from '@playwright/test';

test('focus follows navigation; grid and summary', async ({ page }, testInfo) => {
  await page.route('**/bundle.bin', (route) => route.fulfill({ path: process.env.E2E_BUNDLE! }));
  const shot = (name: string) => page.screenshot({ path: testInfo.outputPath(`${name}.png`), animations: 'disabled' });
  const question = (n: number) => page.getByRole('heading', { name: `Soal #${n}`, exact: true });
  const click = (name: string | RegExp) => page.getByRole('button', { name, exact: true }).click();
  const grid = page.getByRole('dialog', { name: 'Daftar soal' });

  await page.goto('./');
  await page.getByLabel('Kata sandi').fill('latihan');
  await click('Buka kunci');
  await click('Mulai latihan');

  // → then Enter and a letter act on the new question instead of pressing → again.
  await click('Soal berikutnya (boleh dilewati)');
  await expect(question(2)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('a');
  await expect(question(2)).toBeVisible();
  await expect(page.getByRole('checkbox').first()).toBeChecked();

  await click('Soal sebelumnya');
  await expect(question(1)).toBeFocused();

  // Bookmark keeps the focus.
  await click('Tandai soal');
  await expect(page.getByRole('button', { name: 'Hapus tanda soal' })).toBeFocused();

  await page.getByRole('group').getByText('Green', { exact: true }).click();
  await click('Periksa');
  await click('Berikutnya');
  await expect(question(2)).toBeFocused();

  // Grid: closed with Esc, focus is back on the opener; shortcuts do nothing while it is open.
  await click('Buka daftar soal');
  await expect(grid.getByRole('button', { name: 'Soal 1, benar, ditandai' })).toBeVisible();
  await expect(grid.getByRole('button', { name: 'Soal 2, belum dijawab, saat ini' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(grid).toBeHidden();
  await expect(page.getByRole('button', { name: 'Buka daftar soal' })).toBeFocused();
  await expect(question(2)).toBeVisible();

  // Choosing a question in the grid ends on its heading, not on the opener.
  await click('Buka daftar soal');
  await shot('grid');
  await grid.getByRole('button', { name: /^Soal 3,/ }).click();
  await expect(question(3)).toBeFocused();

  await page.getByRole('group').getByText('Three', { exact: true }).click();
  await click('Periksa');
  await click('Selesai');
  await expect(page.getByRole('heading', { name: /Latihan selesai/ })).toBeFocused();
  await expect(page.getByRole('img', { name: 'Skor 33%' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveText([/^#3 · /]);
  await shot('summary');

  // The wrong set is question 3 only; the others are not in that run.
  await click(/Ulangi yang salah/);
  await expect(page.getByText('Soal 1 dari 1', { exact: true })).toBeVisible();
  await click('Buka daftar soal');
  await grid.getByRole('button', { name: /^Soal 1,/ }).click();
  await expect(page.getByRole('status')).toHaveText('Soal ini tidak ada di sesi ini');
  await shot('toast');
  await expect(question(3)).toBeVisible();
});
