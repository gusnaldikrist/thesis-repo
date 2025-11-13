const noop = () => {};
const nextInvoker = (next) => {
  if (typeof next === 'function') {
    next();
  }
};

const middlewareFactory = () => (req = {}, res = {}, next) => {
  nextInvoker(next);
};

const createRouter = () => {
  const router = function routerHandler() {};
  const methods = ['get', 'post', 'put', 'delete', 'patch', 'all'];
  router.stack = [];
  router.use = (...args) => {
    router.stack.push({ type: 'use', args });
    return router;
  };
  for (const method of methods) {
    router[method] = (...args) => {
      router.stack.push({ type: method, args });
      return router;
    };
  }
  router.param = noop;
  router.route = () => router;
  return router;
};

const express = () => {
  const app = createRouter();
  app.set = () => app;
  app.engine = noop;
  app.locals = {};
  app.listen = (port, host, callback) => {
    if (typeof host === 'function') {
      callback = host; // eslint-disable-line no-param-reassign
    }
    if (typeof callback === 'function') {
      callback();
    }
    return { close: noop };
  };
  return app;
};

express.Router = () => createRouter();
express.json = middlewareFactory;
express.urlencoded = () => middlewareFactory();
express.static = () => middlewareFactory();

export default express;
