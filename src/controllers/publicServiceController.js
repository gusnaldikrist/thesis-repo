import prisma from '../config/database.js';

/**
 * List all active services (public)
 */
export const index = async (req, res) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const services = await prisma.service.findMany({
      where: { isActive: true },
      orderBy: [
        { displayOrder: 'asc' },
        { createdAt: 'desc' }
      ],
      select: {
        id: true,
        title: true,
        slug: true,
        externalLink: true,
        displayOrder: true
      }
    });

    return layoutRenderer(
      'public/services/index',
      {
        title: 'Our Services',
        services
      },
      'layouts/main'
    );
  } catch (error) {
    console.error('Failed to load services:', error);
    return res.status(500).render('errors/500', {
      title: 'Error',
      message: 'Failed to load services'
    });
  }
};

/**
 * Show service detail by slug
 */
export const show = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const { slug } = req.params;

    const service = await prisma.service.findUnique({
      where: { slug, isActive: true }
    });

    if (!service) {
      return res.status(404).render('errors/404', {
        title: 'Service Not Found',
        message: 'The service you are looking for does not exist or has been removed.'
      });
    }

    return layoutRenderer(
      'public/services/show',
      {
        title: service.title,
        service
      },
      'layouts/main'
    );
  } catch (error) {
    console.error('Failed to load service:', error);
    return next(error);
  }
};

/**
 * Get active services for navbar/footer (middleware)
 */
export const getActiveServices = async (req, res, next) => {
  try {
    const services = await prisma.service.findMany({
      where: { isActive: true },
      orderBy: [
        { displayOrder: 'asc' },
        { title: 'asc' }
      ],
      select: {
        id: true,
        title: true,
        slug: true
      },
      take: 10 // Limit to prevent navbar overflow
    });

    res.locals.activeServices = services || [];
    return next();
  } catch (error) {
    console.error('Failed to load active services:', error);
    res.locals.activeServices = [];
    return next();
  }
};

export default {
  index,
  show,
  getActiveServices
};
