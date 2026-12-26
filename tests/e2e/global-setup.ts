// Encrypts fixtures/ into a temp dir, so the smoke test never depends on public/bundle.bin.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default function globalSetup(): () => void {
  const dir = mkdtempSync(join(tmpdir(), 'examforti-e2e-'));
  const bundle = join(dir, 'bundle.bin');
  execFileSync(process.execPath, ['scripts/encrypt.ts', 'fixtures', bundle], {
    env: { ...process.env, EXAMFORTI_PASSWORD: 'latihan' },
    stdio: 'inherit',
  });
  process.env.E2E_BUNDLE = bundle; // workers inherit the environment
  return () => rmSync(dir, { recursive: true, force: true });
}
