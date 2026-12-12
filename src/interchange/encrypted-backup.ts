import type { Project } from '../model';
import { exportArchive, importArchive } from './archive';
import { MAX_FILE_BYTES } from './container';

// SWDRX v1 authenticates the entire header as AES-GCM additional data.
// Layout in bytes: SWDRLOCK (8), version (1), random salt (16), random IV (12), encrypted .swdr ZIP, tag (16).
// Keep the KDF parameters fixed per version so an imported file cannot request arbitrary work.
const magic = new TextEncoder().encode('SWDRLOCK');
const version = 1;
const saltStart = magic.length + 1;
const ivStart = saltStart + 16;
const headerSize = ivStart + 12;
const overhead = headerSize + 16;
export const MAX_BACKUP_BYTES = MAX_FILE_BYTES + overhead;

function webCrypto() {
  if (!globalThis.crypto?.subtle) throw new Error('Encrypted backups need a secure connection or localhost with Web Crypto.');
  return globalThis.crypto;
}

async function parameters(header: Uint8Array<ArrayBuffer>, phrase: string, usage: 'encrypt' | 'decrypt') {
  const { subtle } = webCrypto();
  const password = new TextEncoder().encode(phrase.normalize('NFC'));
  const material = await subtle.importKey('raw', password, 'PBKDF2', false, ['deriveKey']);
  password.fill(0);
  const key = await subtle.deriveKey({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000, salt: header.subarray(saltStart, ivStart)
  }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
  const algorithm = { name: 'AES-GCM', iv: header.subarray(ivStart), additionalData: header, tagLength: 128 };
  return { key, algorithm };
}

export async function encryptBackup(project: Project, phrase: string, signal?: AbortSignal): Promise<Uint8Array> {
  signal?.throwIfAborted();
  if ([...phrase.normalize('NFC').trim()].length < 12) throw new Error('Use at least 12 characters for the backup passphrase.');
  const crypto = webCrypto();
  const header = new Uint8Array(headerSize);
  header.set(magic);
  header[magic.length] = version;
  crypto.getRandomValues(header.subarray(saltStart));
  const { key, algorithm } = await parameters(header, phrase, 'encrypt');
  signal?.throwIfAborted();
  const payload = await crypto.subtle.encrypt(algorithm, key, Uint8Array.from(exportArchive(project)));
  signal?.throwIfAborted();
  const sealed = new Uint8Array(headerSize + payload.byteLength);
  sealed.set(header);
  sealed.set(new Uint8Array(payload), headerSize);
  return sealed;
}

export async function decryptBackup(bytes: Uint8Array, phrase: string, signal?: AbortSignal): Promise<Project> {
  signal?.throwIfAborted();
  if (bytes.byteLength > MAX_BACKUP_BYTES) throw new Error('This encrypted backup exceeds the 24 MB restore limit.');
  if (bytes.byteLength <= overhead || !magic.every((value, i) => value === bytes[i])) throw new Error('Invalid encrypted SWDR backup.');
  if (bytes[magic.length] !== version) throw new Error('This encrypted backup uses an unsupported version.');
  const header = Uint8Array.from(bytes.subarray(0, headerSize));
  const { key, algorithm } = await parameters(header, phrase, 'decrypt');
  signal?.throwIfAborted();
  let archive: ArrayBuffer;
  try {
    archive = await webCrypto().subtle.decrypt(algorithm, key, Uint8Array.from(bytes.subarray(headerSize)));
  } catch {
    throw new Error('Incorrect passphrase or damaged backup. Check the passphrase and try again.');
  }
  signal?.throwIfAborted();
  return importArchive(new Uint8Array(archive));
}
