import { optionalImport, optionalDefaultImport } from '../utils/moduleLoader.js';
import prisma from './database.js';
import { isLockedOut, registerFailedAttempt, clearAttempts } from '../services/authLockout.js';

const passport = await optionalDefaultImport('passport', () => import('../utils/stubs/passport.js'));
const localModule = await optionalImport('passport-local', () => import('../utils/stubs/passportLocal.js'));
const { Strategy: LocalStrategy } = localModule;
const bcryptModule = await optionalImport('bcrypt', () => import('../utils/stubs/bcrypt.js'));
const bcrypt = bcryptModule?.default ?? bcryptModule;

passport.use(
  new LocalStrategy(
    {
      usernameField: 'username',
      passwordField: 'password'
    },
    async (username, password, done) => {
      try {
        const lockStatus = isLockedOut(username);
        if (lockStatus.locked) {
          const remainingMinutes = Math.max(1, Math.ceil(lockStatus.remainingMs / 60000));
          return done(null, false, {
            message: `Account temporarily locked. Please try again in ${remainingMinutes} minute(s).`
          });
        }

        const user = await prisma.user.findUnique({
          where: { username }
        });

        if (!user || !user.isActive) {
          registerFailedAttempt(username);
          return done(null, false, {
            message: 'Invalid credentials or inactive account.'
          });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
          registerFailedAttempt(username);
          return done(null, false, { message: 'Invalid username or password.' });
        }

        clearAttempts(username);

        const updatedUser = await prisma.user.update({
          where: { id: user.id },
          data: { lastLogin: new Date() }
        });

        const { password: _password, ...safeUser } = updatedUser;
        return done(null, safeUser);
      } catch (error) {
        return done(error);
      }
    }
  )
);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    console.log('[Passport] Deserializing user with ID:', id);
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      console.error('[Passport] User not found in database. ID:', id);
      return done(null, false);
    }
    if (!user.isActive) {
      console.error('[Passport] User is inactive. Username:', user.username, 'ID:', id);
      return done(null, false);
    }
    const { password: _password, ...safeUser } = user;
    console.log('[Passport] User deserialized successfully. Username:', safeUser.username, 'Role:', safeUser.role);
    return done(null, safeUser);
  } catch (error) {
    console.error('[Passport] Error deserializing user:', error.message, 'ID:', id);
    return done(error);
  }
});

export default passport;
