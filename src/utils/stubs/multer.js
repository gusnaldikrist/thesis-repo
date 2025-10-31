const noop = (req, res, next) => {
  if (typeof next === 'function') {
    next();
  }
};

function createMulterInstance() {
  return {
    single() {
      return noop;
    },
    array() {
      return noop;
    },
    fields() {
      return noop;
    }
  };
}

const multerStub = function multer() {
  return createMulterInstance();
};

multerStub.diskStorage = () => ({});

export default multerStub;
