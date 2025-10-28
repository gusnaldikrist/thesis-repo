import { optionalImport, optionalDefaultImport } from '../utils/moduleLoader.js';
import prisma from './database.js';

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
        const user = await prisma.user.findUnique({
          where: { username }
        });

        if (!user || !user.isActive) {
          return done(null, false, {
            message: 'Invalid credentials or inactive account.'
          });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
          return done(null, false, { message: 'Invalid username or password.' });
        }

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
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || !user.isActive) {
      return done(null, false);
    }
    const { password: _password, ...safeUser } = user;
    return done(null, safeUser);
  } catch (error) {
    return done(error);
  }
});

export default passport;
