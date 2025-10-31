export default function compression() {
  return (req, res, next) => {
    if (typeof next === 'function') {
      next();
    }
  };
}
