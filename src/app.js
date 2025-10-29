import path from 'path';
import { fileURLToPath } from 'url';
import express, { serveStatic, json, urlencoded } from './utils/http.js';
import { optionalDefaultImport } from './utils/moduleLoader.js';
import passport from './config/passport.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import studentRoutes from './routes/student.js';
import uploadRoutes from './routes/upload.js';
import dashboardRoutes from './routes/dashboard.js';
import publicRoutes from './routes/public.js';
import layoutMiddleware from './middleware/layout.js';
import methodOverride from './middleware/methodOverride.js';

const sessionModule = await optionalDefaultImport('express-session', () => import('./utils/stubs/expressSession.js'));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// View engine configuration
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

// Static files
app.use(serveStatic(path.join(__dirname, '..', 'public')));

// Body parsers
app.use(json());
app.use(urlencoded({ extended: true }));

// Method override to support PUT and DELETE via forms
app.use(methodOverride());

// Session configuration (in-memory store for development)
app.use(
  sessionModule({
    secret: process.env.SESSION_SECRET || 'change_me',
    name: process.env.SESSION_NAME || 'thesis_session',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: Number(process.env.SESSION_LIFETIME) || 1000 * 60 * 60 * 2,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax'
    }
  })
);

// Passport initialization
app.use(passport.initialize());
app.use(passport.session());

// Flash + locals middleware
app.use((req, res, next) => {
  res.locals.currentUser = req.user || null;
  res.locals.flash = req.session?.flash || {};
  res.locals.currentPath = req.path || req.url || '/';
  res.locals.currentUrl = req.originalUrl || req.url || '/';
  if (typeof res.locals.pendingReviewCount !== 'number') {
    res.locals.pendingReviewCount = 0;
  }
  if (req.session) {
    delete req.session.flash;
  }
  next();
});

// Layout helper middleware
app.use(layoutMiddleware());

// Routes
app.use('/', authRoutes);
app.use('/', adminRoutes);
app.use('/', studentRoutes);
app.use('/', uploadRoutes);
app.use('/', dashboardRoutes);
app.use('/', publicRoutes);

// Placeholder route
app.get('/', (req, res, next) => {
  if (typeof res.renderWithLayout !== 'function') {
    return next(new Error('Layout middleware not initialized'));
  }

  return res.renderWithLayout('public/index', {
    title: 'Thesis Repository System'
  });
});

// Health check route
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

export default app;
