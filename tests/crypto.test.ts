import { describe, expect, test } from 'vitest';
import fixture from '../fixtures/questions.json';
import { BundleFormatError, WrongPasswordError, decryptBundle, encryptBundle } from '../src/bundle/crypto.ts';
import type { BundleData } from '../src/data/types.ts';

const data = { ...fixture, exhibits: { 'q002-1.png': 'data:image/png;base64,AAAA' } } as BundleData;
const fast = { iterations: 1000 };

test('round trip returns the input', async () => {
  const bytes = await encryptBundle(data, 'latihan', fast);
  expect(await decryptBundle(bytes, 'latihan')).toEqual(data);
});

test('header: magic, big-endian iterations, fresh salt and IV', async () => {
  const a = await encryptBundle(data, 'latihan', fast);
  const b = await encryptBundle(data, 'latihan', fast);
  expect([...a.slice(0, 8)]).toEqual([0x45, 0x58, 0x46, 0x31, 0, 0, 0x03, 0xe8]);
  expect(a.slice(8, 24)).not.toEqual(b.slice(8, 24));
  expect(a.slice(24, 36)).not.toEqual(b.slice(24, 36));
});

test('a view into a larger buffer decrypts', async () => {
  const bytes = await encryptBundle(data, 'latihan', fast);
  const padded = new Uint8Array(bytes.length + 7);
  padded.set(bytes, 7);
  expect(await decryptBundle(padded.subarray(7), 'latihan')).toEqual(data);
});

test('wrong password or tampered ciphertext is WrongPasswordError', async () => {
  const bytes = await encryptBundle(data, 'latihan', fast);
  await expect(decryptBundle(bytes, 'salah')).rejects.toThrow(WrongPasswordError);
  bytes[bytes.length - 1]! ^= 1;
  await expect(decryptBundle(bytes, 'latihan')).rejects.toThrow(WrongPasswordError);
});

describe('BundleFormatError', () => {
  const withIterations = async (n: number) => {
    const bytes = await encryptBundle(data, 'latihan', fast);
    new DataView(bytes.buffer).setUint32(4, n);
    return bytes;
  };
  // A correctly encrypted file whose plaintext is not gzip(JSON).
  const sealed = async (plain: Uint8Array<ArrayBuffer>) => {
    const salt = new Uint8Array(16);
    const iv = new Uint8Array(12);
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode('latihan'), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 1000 },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    );
    const sealedBytes = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
    return new Uint8Array([...new TextEncoder().encode('EXF1'), 0, 0, 3, 232, ...salt, ...iv, ...sealedBytes]);
  };
  const gzip = async (text: string) =>
    new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());

  test.each<[string, () => Promise<Uint8Array>]>([
    ['empty file', async () => new Uint8Array()],
    ['shorter than 52 bytes', async () => (await encryptBundle(data, 'latihan', fast)).slice(0, 51)],
    ['bad magic (an HTML page)', async () => new TextEncoder().encode('<!doctype html><html><head><title>404</title></head></html>')],
    ['0 iterations', () => withIterations(0)],
    ['999 iterations', () => withIterations(999)],
    ['10 000 001 iterations', () => withIterations(10_000_001)],
    ['plaintext not gzip', () => sealed(new TextEncoder().encode('plain'))],
    ['gzip of bad JSON', async () => sealed(await gzip('{oops'))],
  ])('%s', async (_name, make) => {
    await expect(decryptBundle(await make(), 'latihan')).rejects.toThrow(BundleFormatError);
  });

  test.each([0, 999, 10_000_001, 1000.5])('encryptBundle rejects %s iterations', async (iterations) => {
    await expect(encryptBundle(data, 'latihan', { iterations })).rejects.toThrow(RangeError);
  });
});
