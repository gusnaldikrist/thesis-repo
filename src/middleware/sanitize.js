import xss from 'xss';

const defaultWhiteList = xss.getDefaultWhiteList();
const customWhiteList = Object.keys(defaultWhiteList).reduce((acc, tag) => {
  acc[tag] = [...defaultWhiteList[tag], 'class'];
  return acc;
}, {});

const allowedQuillClassRegex =
  /^(ql-align-(center|right|justify)|ql-indent-[1-9]\d*|ql-direction-rtl|ql-size-(small|large|huge)|ql-font-(serif|monospace)|ql-syntax)$/i;

export const xssFilter = new xss.FilterXSS({
  whiteList: customWhiteList,
  onTagAttr: (tag, name, value, isWhiteAttr) => {
    if (name === 'class') {
      const allowed = value
        .split(/\s+/)
        .filter((cls) => allowedQuillClassRegex.test(cls));
      if (allowed.length > 0) {
        return `class="${xss.escapeAttrValue(allowed.join(' '))}"`;
      }
      return '';
    }

    // Defense-in-depth: block data: URIs (such as embedded base64 images or malicious data scripts) in src or href
    if ((name === 'src' || name === 'href') && /^data:/i.test(value.trim())) {
      return '';
    }
  }
});

export const sanitizeValue = (value) => {
  if (typeof value === 'string') {
    return xssFilter.process(value);
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === 'object') {
    if (value instanceof Date || Buffer.isBuffer?.(value)) {
      return value;
    }

    return Object.entries(value).reduce((acc, [key, val]) => {
      acc[key] = sanitizeValue(val);
      return acc;
    }, Array.isArray(value) ? [] : {});
  }

  return value;
};


const sanitizeMiddleware = () => (req, res, next) => {
  try {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeValue(req.body);
    }

    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeValue(req.query);
    }

    if (req.params && typeof req.params === 'object') {
      req.params = sanitizeValue(req.params);
    }
  } catch (error) {
    return next(error);
  }

  return next();
};

export default sanitizeMiddleware;
