import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so the build works under https://<user>.github.io/examforti/.
  base: './',
  // Playwright specs live in tests/e2e and run with Playwright, not Vitest.
  // .agent-office/ holds office worktrees, whose tests are not ours.
  test: { exclude: [...configDefaults.exclude, 'tests/e2e/**', '.agent-office/**'] },
});
