const createTranslator = () => (key, ...args) => {
  if (typeof key === 'object' && key !== null && typeof key.phrase === 'string') {
    const fallback = key.fallback || key.defaultValue || key.phrase;
    return fallback;
  }
  if (typeof args[0] === 'string') {
    return args[0];
  }
  return typeof key === 'string' ? key : '';
};

const translator = createTranslator();

const i18n = {
  configure: () => i18n,
  __: translator,
  __n: (singular, plural, count) => {
    if (count === 1) {
      return typeof singular === 'string' ? singular : '';
    }
    if (typeof plural === 'string') {
      return plural;
    }
    return typeof singular === 'string' ? singular : '';
  },
  getLocale: () => 'en',
  setLocale: () => {},
  init: (req = {}, res = {}, next) => {
    const boundTranslate = (key, defaultValue) => {
      if (typeof key === 'object' && key !== null) {
        return translator(key);
      }
      if (typeof defaultValue === 'string') {
        return defaultValue;
      }
      return typeof key === 'string' ? key : '';
    };

    req.__ = boundTranslate;
    req.__n = i18n.__n;
    req.getLocale = i18n.getLocale;
    req.setLocale = i18n.setLocale;

    if (res) {
      res.__ = boundTranslate;
      res.__n = i18n.__n;
      res.locals = res.locals || {};
      res.locals.__ = boundTranslate;
      res.locals.__n = i18n.__n;
    }

    if (typeof next === 'function') {
      next();
    }
  }
};

export default i18n;
