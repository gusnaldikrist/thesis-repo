import prisma from '../config/database.js';
import { stripHtmlToExcerpt } from '../utils/inputSanitizer.js';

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
 * Safely parse displayOrder to prevent NaN database errors
 */
const parseDisplayOrder = (value) => {
  const parsed = parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
};

/**
 * List all FAQs (admin)
 */
export const index = async (req, res, next) => {
  try {
    const faqs = await prisma.fAQ.findMany({
      orderBy: [
        { displayOrder: 'asc' },
        { createdAt: 'desc' }
      ]
    });

    return res.renderWithLayout(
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
  return res.renderWithLayout(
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

    const trimmedQuestion = question ? String(question).trim() : '';
    const trimmedAnswer = answer ? String(answer).trim() : '';

    // Safeguard against embedded base64 images to prevent database bloat
    if (/data:\s*image\/|data:\s*[^"'\s>]+;base64/i.test(trimmedAnswer)) {
      setFlash(req, 'error', 'Jawaban tidak boleh memuat gambar langsung (base64). Gunakan teks atau tautan eksternal.');
      return res.redirect('/admin/faqs/create');
    }

    const cleanExcerpt = stripHtmlToExcerpt(trimmedAnswer);

    // Validation
    if (!trimmedQuestion || !trimmedAnswer || trimmedAnswer === '<p><br></p>' || cleanExcerpt.length === 0) {
      setFlash(req, 'error', 'Pertanyaan dan jawaban FAQ wajib diisi');
      return res.redirect('/admin/faqs/create');
    }

    const finalDisplayOrder = parseDisplayOrder(displayOrder);

    // Create FAQ
    await prisma.fAQ.create({
      data: {
        question: trimmedQuestion,
        answer: trimmedAnswer,
        displayOrder: finalDisplayOrder,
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
  try {
    const { id } = req.params;

    const faq = await prisma.fAQ.findUnique({
      where: { id }
    });

    if (!faq) {
      setFlash(req, 'error', 'FAQ not found');
      return res.redirect('/admin/faqs');
    }

    return res.renderWithLayout(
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

    const trimmedQuestion = question ? String(question).trim() : '';
    const trimmedAnswer = answer ? String(answer).trim() : '';

    // Safeguard against embedded base64 images to prevent database bloat
    if (/data:\s*image\/|data:\s*[^"'\s>]+;base64/i.test(trimmedAnswer)) {
      setFlash(req, 'error', 'Jawaban tidak boleh memuat gambar langsung (base64). Gunakan teks atau tautan eksternal.');
      return res.redirect(`/admin/faqs/${id}/edit`);
    }

    const cleanExcerpt = stripHtmlToExcerpt(trimmedAnswer);

    // Validation
    if (!trimmedQuestion || !trimmedAnswer || trimmedAnswer === '<p><br></p>' || cleanExcerpt.length === 0) {
      setFlash(req, 'error', 'Pertanyaan dan jawaban FAQ wajib diisi');
      return res.redirect(`/admin/faqs/${id}/edit`);
    }

    const finalDisplayOrder = parseDisplayOrder(displayOrder);

    // Update FAQ
    await prisma.fAQ.update({
      where: { id },
      data: {
        question: trimmedQuestion,
        answer: trimmedAnswer,
        displayOrder: finalDisplayOrder,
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
