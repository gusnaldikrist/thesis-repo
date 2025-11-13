const isModuleNotFoundError = (error, specifier) => {
  if (!error) return false;
  const message = error.message || '';
  return (
    error.code === 'ERR_MODULE_NOT_FOUND' ||
    error.code === 'MODULE_NOT_FOUND' ||
    message.includes(`Cannot find module '${specifier}'`) ||
    message.includes(`Cannot find module \"${specifier}\"`)
  );
};

export async function optionalImport(specifier, fallbackImporter) {
  try {
    return await import(specifier);
  } catch (error) {
    if (isModuleNotFoundError(error, specifier)) {
      if (typeof fallbackImporter === 'function') {
        return fallbackImporter(error);
      }
    }
    throw error;
  }
}

export async function optionalDefaultImport(specifier, fallbackImporter) {
  const module = await optionalImport(specifier, fallbackImporter);
  return module?.default ?? module;
}
