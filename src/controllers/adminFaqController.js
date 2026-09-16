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

    const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;

    return res.renderWithLayout(
      'admin/faqs/index',
      {
        title: t('admin.faqs.title', 'Manage FAQs'),
        pageTitle: t('admin.faqs.title', 'Manage FAQs'),
        breadcrumbs: [],
        faqs
      },
      'layouts/admin'
    );
  } catch (error) {
    console.error('Failed to load FAQs:', error);
    const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
    setFlash(req, 'error', t('admin.faqs.flash.loadFailed', 'Failed to load FAQs'));
    return res.redirect('/admin');
  }
};

/**
 * Show create form
 */
export const create = (req, res) => {
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  return res.renderWithLayout(
    'admin/faqs/create',
    {
      title: t('admin.faqs.form.createTitle', 'Add New FAQ'),
      pageTitle: t('admin.faqs.form.createTitle', 'Add New FAQ'),
      breadcrumbs: []
    },
    'layouts/admin'
  );
};

/**
 * Store new FAQ
 */
export const store = async (req, res) => {
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  try {
    const { question, answer, displayOrder, isActive } = req.body;

    const trimmedQuestion = question ? String(question).trim() : '';
    const trimmedAnswer = answer ? String(answer).trim() : '';

    // Safeguard against embedded base64 images to prevent database bloat
    if (/data:\s*image\/|data:\s*[^"'\s>]+;base64/i.test(trimmedAnswer)) {
      setFlash(req, 'error', t('admin.faqs.flash.noBase64', 'Jawaban tidak boleh memuat gambar langsung (base64). Gunakan teks atau tautan eksternal.'));
      return res.redirect('/admin/faqs/create');
    }

    const cleanExcerpt = stripHtmlToExcerpt(trimmedAnswer);

    // Validation
    if (!trimmedQuestion || !trimmedAnswer || trimmedAnswer === '<p><br></p>' || cleanExcerpt.length === 0) {
      setFlash(req, 'error', t('admin.faqs.flash.questionAnswerRequired', 'Pertanyaan dan jawaban FAQ wajib diisi'));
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

    setFlash(req, 'success', t('admin.faqs.flash.created', 'FAQ created successfully'));
    return res.redirect('/admin/faqs');
  } catch (error) {
    console.error('Failed to create FAQ:', error);
    setFlash(req, 'error', t('admin.faqs.flash.createFailed', 'Failed to create FAQ'));
    return res.redirect('/admin/faqs/create');
  }
};

/**
 * Show edit form
 */
export const edit = async (req, res) => {
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  try {
    const { id } = req.params;

    const faq = await prisma.fAQ.findUnique({
      where: { id }
    });

    if (!faq) {
      setFlash(req, 'error', t('admin.faqs.flash.notFound', 'FAQ not found'));
      return res.redirect('/admin/faqs');
    }

    return res.renderWithLayout(
      'admin/faqs/edit',
      {
        title: t('admin.faqs.form.editTitle', 'Edit FAQ'),
        pageTitle: t('admin.faqs.form.editTitle', 'Edit FAQ'),
        breadcrumbs: [],
        faq
      },
      'layouts/admin'
    );
  } catch (error) {
    console.error('Failed to load FAQ:', error);
    setFlash(req, 'error', t('admin.faqs.flash.loadOneFailed', 'Failed to load FAQ'));
    return res.redirect('/admin/faqs');
  }
};

/**
 * Update FAQ
 */
export const update = async (req, res) => {
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  try {
    const { id } = req.params;
    const { question, answer, displayOrder, isActive } = req.body;

    const trimmedQuestion = question ? String(question).trim() : '';
    const trimmedAnswer = answer ? String(answer).trim() : '';

    // Safeguard against embedded base64 images to prevent database bloat
    if (/data:\s*image\/|data:\s*[^"'\s>]+;base64/i.test(trimmedAnswer)) {
      setFlash(req, 'error', t('admin.faqs.flash.noBase64', 'Jawaban tidak boleh memuat gambar langsung (base64). Gunakan teks atau tautan eksternal.'));
      return res.redirect(`/admin/faqs/${id}/edit`);
    }

    const cleanExcerpt = stripHtmlToExcerpt(trimmedAnswer);

    // Validation
    if (!trimmedQuestion || !trimmedAnswer || trimmedAnswer === '<p><br></p>' || cleanExcerpt.length === 0) {
      setFlash(req, 'error', t('admin.faqs.flash.questionAnswerRequired', 'Pertanyaan dan jawaban FAQ wajib diisi'));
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

    setFlash(req, 'success', t('admin.faqs.flash.updated', 'FAQ updated successfully'));
    return res.redirect('/admin/faqs');
  } catch (error) {
    console.error('Failed to update FAQ:', error);
    setFlash(req, 'error', t('admin.faqs.flash.updateFailed', 'Failed to update FAQ'));
    return res.redirect(`/admin/faqs/${req.params.id}/edit`);
  }
};

/**
 * Delete FAQ
 */
export const destroy = async (req, res) => {
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  try {
    const { id } = req.params;

    await prisma.fAQ.delete({
      where: { id }
    });

    setFlash(req, 'success', t('admin.faqs.flash.deleted', 'FAQ deleted successfully'));
    return res.redirect('/admin/faqs');
  } catch (error) {
    console.error('Failed to delete FAQ:', error);
    setFlash(req, 'error', t('admin.faqs.flash.deleteFailed', 'Failed to delete FAQ'));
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
