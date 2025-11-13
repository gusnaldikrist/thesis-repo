import prisma from '../config/database.js';

/**
 * List all active FAQs (public)
 */
export const index = async (req, res) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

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

    return layoutRenderer(
      'public/faq/index',
      {
        title: 'Frequently Asked Questions',
        faqs
      },
      'layouts/main'
    );
  } catch (error) {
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
