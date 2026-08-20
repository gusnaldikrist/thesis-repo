export const isPlaceholderSecret = (value = '') => {
  const normalized = String(value).trim().toLowerCase();
  return !normalized || normalized === 'change_me' || normalized.startsWith('your_') || normalized.includes('please_replace');
};

export default { isPlaceholderSecret };
