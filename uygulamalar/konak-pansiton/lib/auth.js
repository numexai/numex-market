import crypto from 'node:crypto';

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 32).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(pw, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hash] = parts;
  const h = crypto.scryptSync(String(pw), salt, 32);
  const target = Buffer.from(hash, 'hex');
  return h.length === target.length && crypto.timingSafeEqual(h, target);
}

export function newToken() {
  return crypto.randomBytes(24).toString('hex');
}

export function newId() {
  return crypto.randomBytes(6).toString('hex');
}
