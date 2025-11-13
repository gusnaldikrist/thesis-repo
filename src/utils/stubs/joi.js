const createChain = () => {
  const chain = {
    required() {
      return this;
    },
    optional() {
      return this;
    },
    allow() {
      return this;
    },
    min() {
      return this;
    },
    max() {
      return this;
    },
    pattern() {
      return this;
    },
    integer() {
      return this;
    },
    positive() {
      return this;
    },
    trim() {
      return this;
    },
    valid() {
      return this;
    },
    default() {
      return this;
    },
    messages() {
      return this;
    },
    custom() {
      return this;
    },
    when() {
      return this;
    },
    label() {
      return this;
    }
  };
  return chain;
};

const createObjectSchema = () => ({
  keys() {
    return this;
  },
  unknown() {
    return this;
  },
  append() {
    return this;
  },
  validate(value) {
    return { value, error: null };
  }
});

const joiStub = {
  object() {
    return createObjectSchema();
  },
  string() {
    const chain = createChain();
    chain.validate = (value) => ({ value, error: null });
    return chain;
  },
  number() {
    const chain = createChain();
    chain.validate = (value) => ({ value, error: null });
    return chain;
  },
  boolean() {
    const chain = createChain();
    chain.validate = (value) => ({ value, error: null });
    return chain;
  },
  date() {
    const chain = createChain();
    chain.validate = (value) => ({ value, error: null });
    return chain;
  },
  array() {
    const chain = createChain();
    chain.items = () => chain;
    chain.validate = (value) => ({ value, error: null });
    return chain;
  },
  alternatives() {
    const chain = createChain();
    chain.try = () => chain;
    chain.validate = (value) => ({ value, error: null });
    return chain;
  },
  any() {
    const chain = createChain();
    chain.validate = (value) => ({ value, error: null });
    return chain;
  }
};

export default joiStub;
export const Joi = joiStub;
