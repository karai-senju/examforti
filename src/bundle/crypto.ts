// The bundle format (docs/api.md §2). Web Crypto and CompressionStream only: browser and Node.
import type { BundleData } from '../data/types.ts';

const MAGIC = 'EXF1';
const HEADER = 36; // magic 4, iterations 4, salt 16, IV 12
const MIN_LENGTH = HEADER + 16; // + GCM tag
const DEFAULT_ITERATIONS = 600_000;

/** GCM authentication failed: wrong password or tampered file. */
export class WrongPasswordError extends Error {
  override name = 'WrongPasswordError';
}

/** The file is not a readable bundle. */
export class BundleFormatError extends Error {
  override name = 'BundleFormatError';
}

const validIterations = (n: number) => Number.isInteger(n) && n >= 1_000 && n <= 10_000_000;

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function pipe(bytes: BufferSource, through: CompressionStream | DecompressionStream) {
  return new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer();
}

export async function encryptBundle(data: BundleData, password: string, opts: { iterations?: number } = {}): Promise<Uint8Array> {
  const { iterations = DEFAULT_ITERATIONS } = opts;
  if (!validIterations(iterations)) throw new RangeError('iterations must be an integer 1 000–10 000 000');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('gzip'));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(password, salt, iterations), plain);

  const out = new Uint8Array(HEADER + sealed.byteLength);
  out.set(new TextEncoder().encode(MAGIC));
  new DataView(out.buffer).setUint32(4, iterations);
  out.set(salt, 8);
  out.set(iv, 24);
  out.set(new Uint8Array(sealed), HEADER);
  return out;
}

export async function decryptBundle(bytes: Uint8Array, password: string): Promise<BundleData> {
  // The file is untrusted: check the header before spending time on a key.
  if (bytes.length < MIN_LENGTH) throw new BundleFormatError('file too short');
  const file = new Uint8Array(bytes); // own copy, offset 0
  if (new TextDecoder().decode(file.subarray(0, 4)) !== MAGIC) throw new BundleFormatError('not an EXF1 file');
  const iterations = new DataView(file.buffer).getUint32(4);
  if (!validIterations(iterations)) throw new BundleFormatError('iteration count out of range');

  let key: CryptoKey;
  try {
    key = await deriveKey(password, file.subarray(8, 24), iterations);
  } catch (cause) {
    throw new BundleFormatError('cannot derive the key', { cause });
  }
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: file.subarray(24, HEADER) }, key, file.subarray(HEADER));
  } catch (cause) {
    throw new WrongPasswordError('wrong password or tampered file', { cause });
  }
  try {
    return JSON.parse(new TextDecoder().decode(await pipe(plain, new DecompressionStream('gzip'))));
  } catch (cause) {
    throw new BundleFormatError('decrypted content is not gzipped JSON', { cause });
  }
}
