const csurf = () => (req, res, next) => {
  req.csrfToken = () => 'stub-csrf-token';
  if (typeof next === 'function') {
    next();
  }
};

export default csurf;
