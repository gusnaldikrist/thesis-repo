import prisma from '../config/database.js';
import { slugify, normalizeExternalUrl, stripHtmlToExcerpt } from '../utils/inputSanitizer.js';

export { normalizeExternalUrl };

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
 * Ensure slug is unique by appending number if needed
 */
const ensureUniqueSlug = async (slug, excludeId = null) => {
  let uniqueSlug = slug;
  let counter = 1;

  while (true) {
    const existing = await prisma.service.findUnique({
      where: { slug: uniqueSlug },
      select: { id: true }
    });

    if (!existing || existing.id === excludeId) {
      return uniqueSlug;
    }

    uniqueSlug = `${slug}-${counter}`;
    counter += 1;
  }
};

/**
 * List all services (admin)
 */
export const index = async (req, res, next) => {
  try {
    const services = await prisma.service.findMany({
      orderBy: [
        { displayOrder: 'asc' },
        { createdAt: 'desc' }
      ]
    });

    return res.renderWithLayout(
      'admin/services/index',
      {
        title: 'Manage Services',
        pageTitle: 'Manage Services',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Services', href: '/admin/services' }
        ],
        services
      },
      'layouts/admin'
    );
  } catch (error) {
    console.error('Failed to load services:', error);
    setFlash(req, 'error', 'Failed to load services');
    return res.redirect('/admin');
  }
};

/**
 * Show create form
 */
export const create = (req, res) => {
  return res.renderWithLayout(
    'admin/services/create',
    {
      title: 'Add New Service',
      pageTitle: 'Add New Service',
      breadcrumbs: [
        { label: 'Dashboard', href: '/admin/dashboard' },
        { label: 'Services', href: '/admin/services' },
        { label: 'Add New', href: '/admin/services/create' }
      ]
    },
    'layouts/admin'
  );
};

/**
 * Store new service
 */
export const store = async (req, res) => {
  try {
    const { title, content, externalLink, displayOrder, isActive } = req.body;

    // Validation
    const trimmedTitle = title ? String(title).trim() : '';
    const trimmedContent = content ? String(content).trim() : '';
    const cleanExcerpt = stripHtmlToExcerpt(trimmedContent);
    if (!trimmedTitle || !trimmedContent || trimmedContent === '<p><br></p>' || cleanExcerpt.length === 0) {
      setFlash(req, 'error', 'Title and content are required');
      return res.redirect('/admin/services/create');
    }

    // Safeguard against embedded base64 images to prevent database bloat
    if (/data:\s*image\/|data:\s*[^"'\s>]+;base64/i.test(trimmedContent)) {
      setFlash(req, 'error', 'Konten tidak boleh memuat gambar langsung (base64). Gunakan tautan eksternal.');
      return res.redirect('/admin/services/create');
    }

    // Validate and sanitize externalLink
    let sanitizedExternalLink = null;
    if (externalLink !== undefined && externalLink !== null && String(externalLink).trim() !== '') {
      const urlResult = normalizeExternalUrl(externalLink);
      if (!urlResult.valid) {
        setFlash(req, 'error', urlResult.error || 'Invalid external link');
        return res.redirect('/admin/services/create');
      }
      sanitizedExternalLink = urlResult.url;
    }

    // Generate unique slug
    const baseSlug = slugify(trimmedTitle, 120) || 'service';
    const slug = await ensureUniqueSlug(baseSlug);

    // Safely parse displayOrder to prevent NaN database errors
    const parsedOrder = parseInt(displayOrder, 10);
    const finalDisplayOrder = Number.isInteger(parsedOrder) && parsedOrder >= 0 ? parsedOrder : 0;

    // Create service
    await prisma.service.create({
      data: {
        title: trimmedTitle,
        slug,
        content: trimmedContent,
        externalLink: sanitizedExternalLink,
        displayOrder: finalDisplayOrder,
        isActive: isActive === 'true' || isActive === true
      }
    });

    setFlash(req, 'success', 'Service created successfully');
    return res.redirect('/admin/services');
  } catch (error) {
    console.error('Failed to create service:', error);
    setFlash(req, 'error', 'Failed to create service');
    return res.redirect('/admin/services/create');
  }
};

/**
 * Show edit form
 */
export const edit = async (req, res) => {
  try {
    const { id } = req.params;

    const service = await prisma.service.findUnique({
      where: { id }
    });

    if (!service) {
      setFlash(req, 'error', 'Service not found');
      return res.redirect('/admin/services');
    }

    return res.renderWithLayout(
      'admin/services/edit',
      {
        title: 'Edit Service',
        pageTitle: 'Edit Service',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Services', href: '/admin/services' },
          { label: 'Edit', href: `/admin/services/${id}/edit` }
        ],
        service
      },
      'layouts/admin'
    );
  } catch (error) {
    console.error('Failed to load service:', error);
    setFlash(req, 'error', 'Failed to load service');
    return res.redirect('/admin/services');
  }
};

/**
 * Update service
 */
export const update = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, externalLink, displayOrder, isActive } = req.body;

    // Validation
    const trimmedTitle = title ? String(title).trim() : '';
    const trimmedContent = content ? String(content).trim() : '';
    const cleanExcerpt = stripHtmlToExcerpt(trimmedContent);
    if (!trimmedTitle || !trimmedContent || trimmedContent === '<p><br></p>' || cleanExcerpt.length === 0) {
      setFlash(req, 'error', 'Title and content are required');
      return res.redirect(`/admin/services/${id}/edit`);
    }

    // Safeguard against embedded base64 images to prevent database bloat
    if (/data:\s*image\/|data:\s*[^"'\s>]+;base64/i.test(trimmedContent)) {
      setFlash(req, 'error', 'Konten tidak boleh memuat gambar langsung (base64). Gunakan tautan eksternal.');
      return res.redirect(`/admin/services/${id}/edit`);
    }

    // Validate and sanitize externalLink
    let sanitizedExternalLink = null;
    if (externalLink !== undefined && externalLink !== null && String(externalLink).trim() !== '') {
      const urlResult = normalizeExternalUrl(externalLink);
      if (!urlResult.valid) {
        setFlash(req, 'error', urlResult.error || 'Invalid external link');
        return res.redirect(`/admin/services/${id}/edit`);
      }
      sanitizedExternalLink = urlResult.url;
    }

    // Generate unique slug if title changed
    const baseSlug = slugify(trimmedTitle, 120) || 'service';
    const slug = await ensureUniqueSlug(baseSlug, id);

    // Safely parse displayOrder to prevent NaN database errors
    const parsedOrder = parseInt(displayOrder, 10);
    const finalDisplayOrder = Number.isInteger(parsedOrder) && parsedOrder >= 0 ? parsedOrder : 0;

    // Update service
    await prisma.service.update({
      where: { id },
      data: {
        title: trimmedTitle,
        slug,
        content: trimmedContent,
        externalLink: sanitizedExternalLink,
        displayOrder: finalDisplayOrder,
        isActive: isActive === 'true' || isActive === true
      }
    });

    setFlash(req, 'success', 'Service updated successfully');
    return res.redirect('/admin/services');
  } catch (error) {
    console.error('Failed to update service:', error);
    setFlash(req, 'error', 'Failed to update service');
    return res.redirect(`/admin/services/${req.params.id}/edit`);
  }
};

/**
 * Delete service
 */
export const destroy = async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.service.delete({
      where: { id }
    });

    setFlash(req, 'success', 'Service deleted successfully');
    return res.redirect('/admin/services');
  } catch (error) {
    console.error('Failed to delete service:', error);
    setFlash(req, 'error', 'Failed to delete service');
    return res.redirect('/admin/services');
  }
};

export default {
  index,
  create,
  store,
  edit,
  update,
  destroy,
  normalizeExternalUrl
};

