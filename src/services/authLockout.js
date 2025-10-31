const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS || 5);
const LOCKOUT_DURATION_MINUTES = Number(process.env.LOGIN_LOCKOUT_MINUTES || 15);

const attempts = new Map();

const resolveKey = (username) => (typeof username === 'string' ? username.toLowerCase() : '');

export const registerFailedAttempt = (username) => {
  const key = resolveKey(username);
  if (!key) {
    return;
  }

  const now = Date.now();
  const entry = attempts.get(key) || { count: 0, lastAttempt: 0, lockUntil: 0 };
  const nextCount = entry.count + 1;
  let lockUntil = entry.lockUntil;

  if (nextCount >= MAX_ATTEMPTS) {
    lockUntil = now + LOCKOUT_DURATION_MINUTES * 60 * 1000;
  }

  attempts.set(key, {
    count: nextCount,
    lastAttempt: now,
    lockUntil
  });
};

export const clearAttempts = (username) => {
  const key = resolveKey(username);
  if (!key) {
    return;
  }
  attempts.delete(key);
};

export const isLockedOut = (username) => {
  const key = resolveKey(username);
  if (!key) {
    return { locked: false, remainingMs: 0 };
  }

  const entry = attempts.get(key);
  if (!entry) {
    return { locked: false, remainingMs: 0 };
  }

  const now = Date.now();
  if (entry.lockUntil && entry.lockUntil > now) {
    return { locked: true, remainingMs: entry.lockUntil - now };
  }

  if (entry.lockUntil && entry.lockUntil <= now) {
    attempts.delete(key);
  }

  return { locked: false, remainingMs: 0 };
};

export const getLockoutInfo = (username) => {
  const key = resolveKey(username);
  if (!key) {
    return null;
  }
  const entry = attempts.get(key);
  if (!entry) {
    return null;
  }
  return { ...entry };
};

export default {
  registerFailedAttempt,
  clearAttempts,
  isLockedOut,
  getLockoutInfo
};
