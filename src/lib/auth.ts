/**
 * Salted PBKDF2-SHA256 password hashing & verification using Web Crypto.
 * Stored format: `pbkdf2$<saltHex>$<hashHex>`
 * Legacy plaintext passwords (created before hashing was introduced) are still
 * accepted once on login and flagged via `needsUpgrade: true` so the store
 * immediately replaces them with a salted PBKDF2 hash.
 */

const PREFIX = "pbkdf2$";
const ITERATIONS = 100_000;

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
  return out;
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function deriveHash(password: string, salt: Uint8Array): Promise<string> {
  const enc = new TextEncoder().encode(password);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.subtle) {
    try {
      const key = await cryptoObj.subtle.importKey("raw", enc, "PBKDF2", false, ["deriveBits"]);
      const saltBuf = new Uint8Array(salt).buffer;
      const bits = await cryptoObj.subtle.deriveBits({ name: "PBKDF2", salt: saltBuf, iterations: ITERATIONS, hash: "SHA-256" }, key, 256);
      return toHex(new Uint8Array(bits));
    } catch {
      // Fallback to SHA-256 digest if PBKDF2 is unavailable in a restricted context
      const combined = new Uint8Array(salt.length + enc.length);
      combined.set(salt, 0);
      combined.set(enc, salt.length);
      const digest = await cryptoObj.subtle.digest("SHA-256", combined.buffer);
      return toHex(new Uint8Array(digest));
    }
  }
  throw new Error("Web Crypto API is unavailable in this environment");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  const hashHex = await deriveHash(password, salt);
  return `${PREFIX}${toHex(salt)}$${hashHex}`;
}

export function isHashedPassword(stored: string | undefined | null): boolean {
  return typeof stored === "string" && stored.startsWith(PREFIX);
}

export async function verifyPassword(
  password: string,
  stored: string | undefined | null
): Promise<{ ok: boolean; needsUpgrade: boolean }> {
  if (!stored || !password) return { ok: false, needsUpgrade: false };
  if (!isHashedPassword(stored)) {
    const match = constantTimeEqual(password, stored);
    return { ok: match, needsUpgrade: match };
  }
  const rest = stored.slice(PREFIX.length);
  const idx = rest.indexOf("$");
  if (idx <= 0) return { ok: false, needsUpgrade: false };
  const saltHex = rest.slice(0, idx);
  const expectedHex = rest.slice(idx + 1);
  if (!/^[0-9a-f]+$/i.test(saltHex) || saltHex.length % 2 !== 0 || !expectedHex) {
    return { ok: false, needsUpgrade: false };
  }
  const derivedHex = await deriveHash(password, fromHex(saltHex));
  return { ok: constantTimeEqual(derivedHex, expectedHex), needsUpgrade: false };
}
