const createMemoryClient = ({ url } = {}) => {
  const store = new Map();

  const client = {
    url,
    async connect() {
      return client;
    },
    async disconnect() {
      return client;
    },
    async get(key) {
      if (!store.has(key)) return null;
      const entry = store.get(key);
      if (entry.expiresAt && entry.expiresAt < Date.now()) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },
    async setEx(key, ttlSeconds, value) {
      const expiresAt = Date.now() + Number(ttlSeconds || 0) * 1000;
      store.set(key, { value, expiresAt });
      return 'OK';
    },
    async del(key) {
      store.delete(key);
      return 1;
    },
    async flushAll() {
      store.clear();
      return 'OK';
    },
    on() {
      return client;
    },
  };

  return client;
};

export { createMemoryClient as createClient };
export default { createClient: createMemoryClient };
