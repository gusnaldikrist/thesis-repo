import prisma from '../config/database.js';
import { stripHtmlToExcerpt } from '../utils/inputSanitizer.js';

export { stripHtmlToExcerpt };

/**
 * List all active services (public)
 */
export const index = async (req, res) => {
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
        content: true,
        externalLink: true,
        displayOrder: true
      }
    });

    const servicesWithExcerpt = services.map((service) => ({
      ...service,
      excerpt: stripHtmlToExcerpt(service.content, 130)
    }));

    return res.renderWithLayout(
      'public/services/index',
      {
        title: 'Our Services',
        services: servicesWithExcerpt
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
  try {
    const { slug } = req.params;

    const service = await prisma.service.findFirst({
      where: { slug, isActive: true }
    });

    if (!service) {
      return res.status(404).render('errors/404', {
        title: 'Service Not Found',
        message: 'The service you are looking for does not exist or has been removed.'
      });
    }

    return res.renderWithLayout(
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
  getActiveServices,
  stripHtmlToExcerpt
};

