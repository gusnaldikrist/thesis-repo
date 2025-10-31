export default function expressRateLimit() {
  return (req, res, next) => {
    if (typeof next === 'function') {
      next();
    }
  };
}
