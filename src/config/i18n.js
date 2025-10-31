import path from 'path';
import { fileURLToPath } from 'url';
import { optionalDefaultImport } from '../utils/moduleLoader.js';

const i18nModule = await optionalDefaultImport('i18n', () => import('../utils/stubs/i18n.js'));
const i18n = i18nModule?.default ?? i18nModule;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const localesDirectory = path.join(__dirname, '..', 'locales');

i18n.configure({
  locales: ['id', 'en'],
  defaultLocale: 'id',
  directory: localesDirectory,
  cookie: 'language',
  queryParameter: 'lang',
  updateFiles: false,
  syncFiles: false,
  objectNotation: true,
  autoReload: false
});

export default i18n;
