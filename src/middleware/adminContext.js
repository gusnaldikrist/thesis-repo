import prisma from '../config/database.js';

const isPrismaUnavailable = (error) => typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const adminContext = async (req, res, next) => {
  try {
    const pendingReviewCount = await prisma.thesis.count({
      where: { status: 'PENDING' }
    });

    res.locals.pendingReviewCount = pendingReviewCount;
  } catch (error) {
    if (!isPrismaUnavailable(error)) {
      return next(error);
    }

    res.locals.pendingReviewCount = 0;
  }

  return next();
};

export default adminContext;
