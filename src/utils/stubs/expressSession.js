const session = () => (req = {}, res = {}, next) => {
  if (!req.session) {
    req.session = {};
  }
  req.session.cookie = req.session.cookie || {};
  if (typeof next === 'function') {
    next();
  }
};

export default session;
