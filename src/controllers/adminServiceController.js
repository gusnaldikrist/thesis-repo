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
 * Generate unique slug from title
 */
const generateSlug = (title) => {
  return String(title)
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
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
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const services = await prisma.service.findMany({
      orderBy: [
        { displayOrder: 'asc' },
        { createdAt: 'desc' }
      ]
    });

    return layoutRenderer(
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
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  return layoutRenderer(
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
    if (!title || !content) {
      setFlash(req, 'error', 'Title and content are required');
      return res.redirect('/admin/services/create');
    }

    // Generate unique slug
    const baseSlug = generateSlug(title);
    const slug = await ensureUniqueSlug(baseSlug);

    // Create service
    await prisma.service.create({
      data: {
        title: title.trim(),
        slug,
        content: content.trim(),
        externalLink: externalLink?.trim() || null,
        displayOrder: displayOrder ? parseInt(displayOrder, 10) : 0,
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
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const { id } = req.params;

    const service = await prisma.service.findUnique({
      where: { id }
    });

    if (!service) {
      setFlash(req, 'error', 'Service not found');
      return res.redirect('/admin/services');
    }

    return layoutRenderer(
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
    if (!title || !content) {
      setFlash(req, 'error', 'Title and content are required');
      return res.redirect(`/admin/services/${id}/edit`);
    }

    // Generate unique slug if title changed
    const baseSlug = generateSlug(title);
    const slug = await ensureUniqueSlug(baseSlug, id);

    // Update service
    await prisma.service.update({
      where: { id },
      data: {
        title: title.trim(),
        slug,
        content: content.trim(),
        externalLink: externalLink?.trim() || null,
        displayOrder: displayOrder ? parseInt(displayOrder, 10) : 0,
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
  destroy
};
