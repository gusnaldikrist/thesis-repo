class PassportStub {
  constructor() {
    this._strategies = new Map();
    this._serializeUser = (user, done) => done(null, user);
    this._deserializeUser = (obj, done) => done(null, obj);
  }

  use(strategy) {
    if (!strategy || typeof strategy.authenticate !== 'function') {
      throw new Error('Strategy must implement an authenticate method.');
    }
    const name = strategy.name || 'default';
    this._strategies.set(name, strategy);
    return this;
  }

  initialize() {
    return (req = {}, res = {}, next) => {
      req._passport = { instance: this };
      req.isAuthenticated = () => Boolean(req.user);
      req.logIn = (user, done = () => {}) => {
        this._serializeUser(user, (err, identifier) => {
          if (err) {
            done(err);
            return;
          }
          req.user = user;
          req.session = req.session || {};
          req.session.passport = { user: identifier };
          done();
        });
      };
      req.logout = (done = () => {}) => {
        if (req.session && req.session.passport) {
          delete req.session.passport;
        }
        delete req.user;
        done();
      };
      if (typeof next === 'function') {
        next();
      }
    };
  }

  session() {
    return async (req = {}, res = {}, next) => {
      try {
        const identifier = req.session?.passport?.user;
        if (identifier !== undefined) {
          await new Promise((resolve, reject) => {
            this._deserializeUser(identifier, (err, user) => {
              if (err) {
                reject(err);
                return;
              }
              if (user) {
                req.user = user;
              }
              resolve();
            });
          });
        }
        if (typeof next === 'function') {
          next();
        }
      } catch (error) {
        if (typeof next === 'function') {
          next(error);
        }
      }
    };
  }

  authenticate(name, callback) {
    const strategy = this._strategies.get(name);
    if (!strategy) {
      throw new Error(`Strategy '${name}' has not been registered.`);
    }

    return async (req = {}, res = {}, next = () => {}) => {
      const done = (err, user, info) => {
        if (typeof callback === 'function') {
          return callback(err, user, info);
        }
        if (err) {
          return next(err);
        }
        if (!user) {
          res.status?.(401)?.end?.();
          return undefined;
        }
        return req.logIn(user, (loginError) => {
          if (loginError) {
            next(loginError);
            return;
          }
          next();
        });
      };

      try {
        await strategy.authenticate(req, { done });
      } catch (error) {
        next(error);
      }
      return undefined;
    };
  }

  serializeUser(callback) {
    this._serializeUser = callback;
  }

  deserializeUser(callback) {
    this._deserializeUser = callback;
  }
}

const passport = new PassportStub();

export default passport;
