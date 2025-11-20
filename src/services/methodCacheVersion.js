let methodCacheVersion = 0;

export const getMethodCacheVersion = () => methodCacheVersion;

export const bumpMethodCacheVersion = () => {
  methodCacheVersion += 1;
  return methodCacheVersion;
};

export default {
  getMethodCacheVersion,
  bumpMethodCacheVersion
};
