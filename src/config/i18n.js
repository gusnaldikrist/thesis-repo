import path from 'path';
import { fileURLToPath } from 'url';
import i18n from 'i18n';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const localesDirectory = path.join(__dirname, '..', 'locales');

i18n.configure({
  locales: ['id', 'en'],
  defaultLocale: 'en',
  directory: localesDirectory,
  cookie: 'language',
  queryParameter: 'lang',
  updateFiles: false,
  syncFiles: false,
  objectNotation: true,
  autoReload: false
});

export default i18n;
