import prisma from '../config/database.js';

/**
 * Set flash message in session
 */
const setFlash = (req, type, message) => {
  if (!req?.session || !type || !message) {
    return;
  }
  const previous = req.session.flash || {};
  req.session.flash = { ...previous, [type]: message };
};

/**
 * List all FAQs (admin)
 */
export const index = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const faqs = await prisma.fAQ.findMany({
      orderBy: [
        { displayOrder: 'asc' },
        { createdAt: 'desc' }
      ]
    });

    return layoutRenderer(
      'admin/faqs/index',
      {
        title: 'Manage FAQs',
        pageTitle: 'Manage FAQs',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'FAQs', href: '/admin/faqs' }
        ],
        faqs
      },
      'layouts/admin'
    );
  } catch (error) {
    console.error('Failed to load FAQs:', error);
    setFlash(req, 'error', 'Failed to load FAQs');
    return res.redirect('/admin');
  }
};

/**
 * Show create form
 */
export const create = (req, res) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  return layoutRenderer(
    'admin/faqs/create',
    {
      title: 'Add New FAQ',
      pageTitle: 'Add New FAQ',
      breadcrumbs: [
        { label: 'Dashboard', href: '/admin/dashboard' },
        { label: 'FAQs', href: '/admin/faqs' },
        { label: 'Add New', href: '/admin/faqs/create' }
      ]
    },
    'layouts/admin'
  );
};

/**
 * Store new FAQ
 */
export const store = async (req, res) => {
  try {
    const { question, answer, displayOrder, isActive } = req.body;

    // Validation
    if (!question || !answer) {
      setFlash(req, 'error', 'Question and answer are required');
      return res.redirect('/admin/faqs/create');
    }

    // Create FAQ
    await prisma.fAQ.create({
      data: {
        question: question.trim(),
        answer: answer.trim(),
        displayOrder: displayOrder ? parseInt(displayOrder, 10) : 0,
        isActive: isActive === 'true' || isActive === true
      }
    });

    setFlash(req, 'success', 'FAQ created successfully');
    return res.redirect('/admin/faqs');
  } catch (error) {
    console.error('Failed to create FAQ:', error);
    setFlash(req, 'error', 'Failed to create FAQ');
    return res.redirect('/admin/faqs/create');
  }
};

/**
 * Show edit form
 */
export const edit = async (req, res) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const { id } = req.params;

    const faq = await prisma.fAQ.findUnique({
      where: { id }
    });

    if (!faq) {
      setFlash(req, 'error', 'FAQ not found');
      return res.redirect('/admin/faqs');
    }

    return layoutRenderer(
      'admin/faqs/edit',
      {
        title: 'Edit FAQ',
        pageTitle: 'Edit FAQ',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'FAQs', href: '/admin/faqs' },
          { label: 'Edit', href: `/admin/faqs/${id}/edit` }
        ],
        faq
      },
      'layouts/admin'
    );
  } catch (error) {
    console.error('Failed to load FAQ:', error);
    setFlash(req, 'error', 'Failed to load FAQ');
    return res.redirect('/admin/faqs');
  }
};

/**
 * Update FAQ
 */
export const update = async (req, res) => {
  try {
    const { id } = req.params;
    const { question, answer, displayOrder, isActive } = req.body;

    // Validation
    if (!question || !answer) {
      setFlash(req, 'error', 'Question and answer are required');
      return res.redirect(`/admin/faqs/${id}/edit`);
    }

    // Update FAQ
    await prisma.fAQ.update({
      where: { id },
      data: {
        question: question.trim(),
        answer: answer.trim(),
        displayOrder: displayOrder ? parseInt(displayOrder, 10) : 0,
        isActive: isActive === 'true' || isActive === true
      }
    });

    setFlash(req, 'success', 'FAQ updated successfully');
    return res.redirect('/admin/faqs');
  } catch (error) {
    console.error('Failed to update FAQ:', error);
    setFlash(req, 'error', 'Failed to update FAQ');
    return res.redirect(`/admin/faqs/${req.params.id}/edit`);
  }
};

/**
 * Delete FAQ
 */
export const destroy = async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.fAQ.delete({
      where: { id }
    });

    setFlash(req, 'success', 'FAQ deleted successfully');
    return res.redirect('/admin/faqs');
  } catch (error) {
    console.error('Failed to delete FAQ:', error);
    setFlash(req, 'error', 'Failed to delete FAQ');
    return res.redirect('/admin/faqs');
  }
};

export default {
  index,
  create,
  store,
  edit,
  update,
  destroy
};
