export class Strategy {
  constructor(options = {}, verify) {
    if (typeof options === 'function') {
      this.verify = options;
      this.options = {};
    } else {
      this.options = options || {};
      this.verify = verify;
    }
    if (typeof this.verify !== 'function') {
      throw new Error('LocalStrategy requires a verify callback.');
    }
    this.name = 'local';
  }

  async authenticate(req = {}, { done } = {}) {
    const usernameField = this.options.usernameField || 'username';
    const passwordField = this.options.passwordField || 'password';
    const username = req.body?.[usernameField];
    const password = req.body?.[passwordField];
    const verified = (err, user, info) => {
      if (typeof done === 'function') {
        done(err, user, info);
      }
    };
    try {
      await this.verify(username, password, verified);
    } catch (error) {
      if (typeof done === 'function') {
        done(error);
      }
    }
  }
}
