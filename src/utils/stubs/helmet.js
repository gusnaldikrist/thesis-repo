const helmet = () => (req, res, next) => {
  if (typeof next === 'function') {
    next();
  }
};

const passthrough = () => (req, res, next) => {
  if (typeof next === 'function') {
    next();
  }
};

helmet.contentSecurityPolicy = passthrough;
helmet.crossOriginEmbedderPolicy = passthrough;
helmet.crossOriginOpenerPolicy = passthrough;
helmet.dnsPrefetchControl = passthrough;
helmet.frameguard = passthrough;
helmet.hsts = passthrough;
helmet.permittedCrossDomainPolicies = passthrough;
helmet.referrerPolicy = passthrough;
helmet.xssFilter = passthrough;
helmet.noSniff = passthrough;

export default helmet;
