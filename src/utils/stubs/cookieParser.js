const cookieParser = () => (req, res, next) => {
  if (!req.cookies) {
    req.cookies = {};
  }
  if (typeof next === 'function') {
    next();
  }
};

export default cookieParser;
