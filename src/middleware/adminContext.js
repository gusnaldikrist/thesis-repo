const adminContext = async (req, res, next) => {
  // Review workflow has been simplified - no longer tracking pending reviews
  res.locals.pendingReviewCount = 0;
  return next();
};

export default adminContext;
