import path from 'path';
import { fileURLToPath } from 'url';
import express, { serveStatic, json, urlencoded } from './utils/http.js';
import { optionalDefaultImport } from './utils/moduleLoader.js';
import i18n from './config/i18n.js';
import passport from './config/passport.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import uploadRoutes from './routes/upload.js';
import dashboardRoutes from './routes/dashboard.js';
import publicRoutes from './routes/public.js';
import backupRoutes from './routes/backup.js';
import layoutMiddleware from './middleware/layout.js';
import methodOverride from './middleware/methodOverride.js';
import errorHandler from './middleware/errorHandler.js';
import sanitizeMiddleware from './middleware/sanitize.js';
import { generalRateLimiter } from './middleware/rateLimit.js';
import { generateToken as csrfGenerateToken } from './middleware/csrfProtection.js';
import { getBrandingSettings } from './services/brandingService.js';
import { getContactSettings } from './services/contactService.js';
import { getActiveServices } from './controllers/publicServiceController.js';
import { createSessionMiddleware } from './config/session.js';

const helmetModule = await optionalDefaultImport('helmet', () => import('./utils/stubs/helmet.js'));
const compressionModule = await optionalDefaultImport('compression', () => import('./utils/stubs/compression.js'));
const cookieParserModule = await optionalDefaultImport('cookie-parser', () =>
  import('./utils/stubs/cookieParser.js')
);
const csrfModule = await optionalDefaultImport('csurf', () => import('./utils/stubs/csurf.js'));

const availableLocales = (typeof i18n?.getLocales === 'function' && i18n.getLocales().length
  ? i18n.getLocales()
  : ['id', 'en']);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const trustProxyEnabled = process.env.TRUST_PROXY === 'true' || process.env.NODE_ENV === 'production';
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS) || 1;
if (trustProxyEnabled) {
  app.set('trust proxy', trustProxyHops);
}

app.disable?.('x-powered-by');

const helmet =
  typeof helmetModule === 'function'
    ? helmetModule
    : typeof helmetModule?.default === 'function'
    ? helmetModule.default
    : null;

if (helmet) {
  const contentSecurityPolicyDirectives = {
    defaultSrc: ["'self'"],
    baseUri: ["'self'"],
    childSrc: ["'self'", 'blob:', 'https://www.google.com', 'https://maps.google.com'],
    connectSrc: ["'self'", 'https://unpkg.com', 'https://cdn.jsdelivr.net', 'https://cdnjs.cloudflare.com'],
    fontSrc: ["'self'", 'https://fonts.googleapis.com', 'https://fonts.gstatic.com', 'data:'],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
    imgSrc: ["'self'", 'data:', 'https:'],
    objectSrc: ["'none'"],
    scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.tailwindcss.com", "https://cdnjs.cloudflare.com", "https://cdn.jsdelivr.net", "https://unpkg.com"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdn.jsdelivr.net', 'https://unpkg.com'],
    workerSrc: ["'self'", 'blob:', 'https://cdnjs.cloudflare.com']
  };

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin' }
    })
  );

  // CSP disabled for HTTP deployment - Enable with SSL
  // if (typeof helmet.contentSecurityPolicy === 'function') {
  //   app.use(
  //     helmet.contentSecurityPolicy({
  //       directives: contentSecurityPolicyDirectives
  //     })
  //   );
  // }

  // HSTS disabled - Enable only when SSL is configured
  // if (typeof helmet.hsts === 'function' && process.env.NODE_ENV === 'production') {
  //   app.use(
  //     helmet.hsts({
  //       maxAge: 60 * 60 * 24 * 365,
  //       includeSubDomains: true,
  //       preload: true
  //     })
  //   );
  // }

  if (typeof helmet.frameguard === 'function') {
    app.use(helmet.frameguard({ action: 'deny' }));
  }

  if (typeof helmet.referrerPolicy === 'function') {
    app.use(helmet.referrerPolicy({ policy: 'no-referrer' }));
  }

  if (typeof helmet.permittedCrossDomainPolicies === 'function') {
    app.use(helmet.permittedCrossDomainPolicies());
  }

  if (typeof helmet.xssFilter === 'function') {
    app.use(helmet.xssFilter());
  }

  if (typeof helmet.noSniff === 'function') {
    app.use(helmet.noSniff());
  }
}

// View engine configuration
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

const compression =
  typeof compressionModule === 'function'
    ? compressionModule
    : typeof compressionModule?.default === 'function'
    ? compressionModule.default
    : null;

if (compression) {
  app.use(compression());
}

// Static files
const STATIC_CACHE_SECONDS = Number(process.env.STATIC_CACHE_SECONDS || 60 * 60 * 24);
app.use(
  serveStatic(path.join(__dirname, '..', 'public'), {
    maxAge: STATIC_CACHE_SECONDS * 1000,
    etag: true,
    setHeaders: (res, filePath) => {
      if (!res?.setHeader) {
        return;
      }

      const normalized = filePath.toLowerCase();
      if (/(?:\.html|\.htm)$/.test(normalized)) {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      } else if (/(?:\.js|\.css|\.svg|\.png|\.jpg|\.jpeg|\.gif|\.webp|\.ico|\.woff2?)$/.test(normalized)) {
        res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    },
  })
);

if (typeof generalRateLimiter === 'function') {
  app.use(generalRateLimiter);
}

// Body parsers
app.use(json());
app.use(urlencoded({ extended: true }));

app.use(sanitizeMiddleware());

app.use(async (req, res, next) => {
  try {
    res.locals.branding = await getBrandingSettings();
  } catch (error) {
    res.locals.branding = res.locals.branding || null;
  }

  try {
    res.locals.globalContact = await getContactSettings();
  } catch (error) {
    res.locals.globalContact = res.locals.globalContact || null;
  }

  next();
});

// Load active services for navbar/footer
app.use(getActiveServices);

// Method override to support PUT and DELETE via forms
app.use(methodOverride());

// Internationalisation middleware
app.use(i18n.init);

const cookieParser =
  typeof cookieParserModule === 'function'
    ? cookieParserModule
    : typeof cookieParserModule?.default === 'function'
    ? cookieParserModule.default
    : null;

if (cookieParser) {
  app.use(cookieParser(process.env.COOKIE_SECRET || process.env.SESSION_SECRET || 'change_me'));
}

const applyTemplateVariables = (value, variables = {}) => {
  if (typeof value !== 'string' || !variables || typeof variables !== 'object') {
    return value;
  }

  return Object.keys(variables).reduce((accumulator, key) => {
    const token = new RegExp(`\\{\\{\\s*${key}\\s*\\}}`, 'g');
    return accumulator.replace(token, String(variables[key] ?? ''));
  }, value);
};

app.use((req, res, next) => {
  const langParam = typeof req.query?.lang === 'string' ? req.query.lang : null;

  // If lang parameter is explicitly provided, set locale and cookie
  if (langParam && availableLocales.includes(langParam) && typeof req.setLocale === 'function') {
    req.setLocale(langParam);
    const baseCookie = `language=${langParam}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`;
    const cookieValue =
      process.env.NODE_ENV === 'production' ? `${baseCookie}; Secure` : baseCookie;

    if (typeof res.append === 'function') {
      res.append('Set-Cookie', cookieValue);
    } else if (typeof res.setHeader === 'function') {
      const existing = typeof res.getHeader === 'function' ? res.getHeader('Set-Cookie') : undefined;
      if (Array.isArray(existing)) {
        res.setHeader('Set-Cookie', [...existing, cookieValue]);
      } else if (typeof existing === 'string' && existing.length > 0) {
        res.setHeader('Set-Cookie', [existing, cookieValue]);
      } else {
        res.setHeader('Set-Cookie', cookieValue);
      }
    }
  } else if (!langParam && typeof req.setLocale === 'function') {
    // If no lang parameter provided, enforce default locale (ignore cookie for consistency)
    req.setLocale('en');
  }

  const currentLocale =
    typeof req.getLocale === 'function' ? req.getLocale() : availableLocales[0] || 'en';
  const rawTranslate =
    typeof req.__ === 'function'
      ? (phrase, ...args) => req.__(phrase, ...args)
      : (phrase) => (typeof phrase === 'string' ? phrase : '');
  const rawPlural =
    typeof req.__n === 'function'
      ? (singular, plural, count, ...args) => req.__n(singular, plural, count, ...args)
      : null;

  const translate = (key, defaultValue, variables) => {
    if (typeof key !== 'string' || !key.length) {
      return typeof defaultValue === 'string' ? defaultValue : '';
    }

    const translationCandidate = rawTranslate({ phrase: key, locale: currentLocale });
    let resolved = typeof translationCandidate === 'string' ? translationCandidate : key;

    if (resolved === key && typeof defaultValue === 'string' && defaultValue.length) {
      resolved = defaultValue;
    }

    if (variables && typeof variables === 'object') {
      resolved = applyTemplateVariables(resolved, variables);
    }

    return resolved;
  };

  const translatePlural = (
    singularKey,
    pluralKey,
    count,
    defaultSingular,
    defaultPlural,
    variables
  ) => {
    if (!rawPlural) {
      const fallback = count === 1 ? defaultSingular : defaultPlural;
      return translate(count === 1 ? singularKey : pluralKey, fallback, variables);
    }

    const singular = translate(singularKey, defaultSingular, variables);
    const plural = translate(pluralKey, defaultPlural, variables);
    const selection = count === 1 ? singular : plural;
    const value = rawPlural(singular, plural, count, { locale: currentLocale });
    return typeof value === 'string' ? value : selection;
  };

  req.t = translate;
  res.locals.locale = currentLocale;
  res.locals.availableLocales = availableLocales;
  res.locals.t = translate;
  res.locals.n = translatePlural;
  res.locals.__ = rawTranslate;
  res.locals.__n = rawPlural;
  res.locals.languageName = (localeCode) =>
    translate(`language.${localeCode}`, localeCode?.toUpperCase?.() ?? '');
  res.locals.buildLangUrl = (localeCode) => {
    try {
      const baseHost = req.get ? req.get('host') : req.headers?.host || 'localhost';
      const protocol = req.protocol || 'http';
      const origin = `${protocol}://${baseHost}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/', origin);
      targetUrl.searchParams.set('lang', localeCode);
      return `${targetUrl.pathname}${targetUrl.search}`;
    } catch (error) {
      return `?lang=${localeCode}`;
    }
  };

  next();
});

const sessionMiddleware = await createSessionMiddleware();
app.use(sessionMiddleware);

// Passport initialization
app.use(passport.initialize());
app.use(passport.session());

// DEPRECATED: Old csurf package middleware - replaced by custom CSRF protection
// const csrfProtection =
//   typeof csrfModule === 'function'
//     ? csrfModule({
//         cookie: {
//           httpOnly: true,
//           sameSite: 'lax',
//           secure: process.env.NODE_ENV === 'production'
//         }
//       })
//     : typeof csrfModule?.default === 'function'
//     ? csrfModule.default({
//         cookie: {
//           httpOnly: true,
//           sameSite: 'lax',
//           secure: process.env.NODE_ENV === 'production'
//         }
//       })
//     : null;

// if (csrfProtection && cookieParser) {
//   app.use(csrfProtection);
// }

// Generate CSRF token for all requests
app.use(csrfGenerateToken);

// Flash + locals middleware
app.use((req, res, next) => {
  res.locals.currentUser = req.user || null;
  res.locals.flash = req.session?.flash || {};
  res.locals.currentPath = req.path || req.url || '/';
  res.locals.currentUrl = req.originalUrl || req.url || '/';
  if (typeof res.locals.pendingReviewCount !== 'number') {
    res.locals.pendingReviewCount = 0;
  }
  if (!res.locals.publicStats) {
    res.locals.publicStats = {
      totalTheses: 0
    };
  }
  if (req.session) {
    delete req.session.flash;
  }
  next();
});

// DEPRECATED: Old csurf token getter - now handled by custom csrfGenerateToken middleware
// app.use((req, res, next) => {
//   if (typeof req.csrfToken === 'function') {
//     try {
//       const token = req.csrfToken();
//       res.locals.csrfToken = () => token;
//       res.locals.csrfTokenValue = token;
//     } catch (error) {
//       return next(error);
//     }
//   } else {
//     res.locals.csrfToken = null;
//     res.locals.csrfTokenValue = null;
//   }
//
//   return next();
// });

// Layout helper middleware
app.use(layoutMiddleware());

// Favicon (avoid noisy 404 logs when no icon is configured)
app.get('/favicon.ico', (req, res) => res.status(204).end());

// Routes
// IMPORTANT: Route order matters! More specific routes must come before general ones.
// Admin routes must be registered BEFORE backup routes because backup uses '/admin' prefix
// with requireSuperAdmin middleware that would block all /admin/* requests for ADMIN role.
app.use('/', authRoutes);
app.use('/', adminRoutes);          // Must be before backupRoutes to handle /admin/dashboard etc.
app.use('/admin', backupRoutes);   // Backup routes require SUPER_ADMIN, so must be after adminRoutes
app.use('/', uploadRoutes);
app.use('/', dashboardRoutes);
app.use('/', publicRoutes);

// Health check route
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((req, res, next) => {
  const notFoundError = new Error(
    typeof req.t === 'function'
      ? req.t('errors.404.description', 'The page you are looking for was not found.')
      : 'The page you are looking for was not found.'
  );
  notFoundError.status = 404;
  next(notFoundError);
});

app.use(errorHandler);

export default app;
