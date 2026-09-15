import prisma from '../config/database.js';

/**
 * List all active FAQs (public)
 */
export const index = async (req, res, next) => {
  try {
    const faqs = await prisma.fAQ.findMany({
      where: { isActive: true },
      orderBy: [
        { displayOrder: 'asc' },
        { createdAt: 'desc' }
      ],
      select: {
        id: true,
        question: true,
        answer: true,
        displayOrder: true
      }
    });

    const isIndonesian = typeof req.getLocale === 'function' && req.getLocale() === 'id';
    const pageTitle = typeof req.t === 'function'
      ? req.t('faq.title', isIndonesian ? 'Pertanyaan Umum' : 'Frequently Asked Questions')
      : (isIndonesian ? 'Pertanyaan Umum' : 'Frequently Asked Questions');

    return res.renderWithLayout(
      'public/faq/index',
      {
        title: pageTitle,
        faqs: Array.isArray(faqs) ? faqs : []
      },
      'layouts/main'
    );
  } catch (error) {
    if (typeof next === 'function') {
      return next(error);
    }
    console.error('Failed to load FAQs:', error);
    return res.status(500).render('errors/500', {
      title: 'Error',
      message: 'Failed to load FAQs',
      details: [],
      stack: null,
      showStack: false
    });
  }
};

export default {
  index
};

