const createTransport = () => ({
  log(info, callback) {
    if (info?.level === 'error') {
      console.error(info?.message, info);
    } else {
      console.log(info?.message, info);
    }
    if (typeof callback === 'function') {
      callback();
    }
  }
});

const createLogger = () => ({
  info(message, meta) {
    console.log(message, meta || {});
  },
  error(message, meta) {
    console.error(message, meta || {});
  },
  warn(message, meta) {
    console.warn(message, meta || {});
  },
  debug(message, meta) {
    console.debug(message, meta || {});
  },
  child() {
    return this;
  }
});

const transports = {
  File: function File() {
    Object.assign(this, createTransport());
  },
  Console: function Console() {
    Object.assign(this, createTransport());
  }
};

const format = {
  json() {
    return {};
  },
  simple() {
    return {};
  },
  combine() {
    return {};
  },
  timestamp() {
    return {};
  },
  printf(fn) {
    return fn;
  }
};

export default {
  createLogger,
  transports,
  format
};

export { createLogger, transports, format };
