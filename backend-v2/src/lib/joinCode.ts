/**
 * Team join code kept so it can be shown again (spec booth-issues-events-colours A4/B1). AES-256-GCM with a key derived
 * (HKDF-SHA256) from JWT_SECRET; random 12-byte IV; stored as base64url "iv.tag.data". The hash stays the join lookup.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { env } from '../config.js';

const key = Buffer.from(hkdfSync('sha256', env.JWT_SECRET, 'elvote', 'elvote-join-code', 32));

export function sealCode(code: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(code, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

/** The code, or null when it cannot be opened (e.g. the secret changed: the super-admin then replaces the code). */
export function openCode(sealed: string | null): string | null {
  if (!sealed) return null;
  try {
    const [iv, tag, data] = sealed.split('.').map((x) => Buffer.from(x, 'base64url'));
    const d = createDecipheriv('aes-256-gcm', key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export const newCode = () => randomBytes(6).toString('base64url').replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase().padEnd(8, '7');
