import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';

const HASH_PREFIX = 'stub-bcrypt';

export async function hash(plainText, saltRounds = 10) {
  if (typeof plainText !== 'string') {
    throw new TypeError('Password must be a string.');
  }
  const salt = randomBytes(Math.max(16, saltRounds));
  const digest = scryptSync(plainText, salt, 64);
  return `${HASH_PREFIX}$${salt.toString('hex')}$${digest.toString('hex')}`;
}

export async function compare(plainText, hashed) {
  if (typeof hashed !== 'string' || !hashed.startsWith(`${HASH_PREFIX}$`)) {
    return false;
  }
  const [, , saltHex, digestHex] = hashed.split('$');
  const salt = Buffer.from(saltHex, 'hex');
  const existingDigest = Buffer.from(digestHex, 'hex');
  const computedDigest = scryptSync(plainText, salt, 64);
  return timingSafeEqual(existingDigest, computedDigest);
}

export default {
  hash,
  compare,
};
