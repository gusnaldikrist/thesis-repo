const SETTINGS_BREADCRUMBS = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Settings', href: '/admin/settings' }
];

const renderWithLayout = (res, view, payload = {}) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  return renderer(
    view,
    {
      title: 'Admin Settings',
      pageTitle: 'Settings',
      breadcrumbs: SETTINGS_BREADCRUMBS,
      ...payload
    },
    'layouts/admin'
  );
};

export const index = async (req, res, next) => {
  try {
    return renderWithLayout(res, 'admin/settings/index', {
      environment: {
        node: process.version,
        platform: process.platform,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      },
      user: {
        name: req.user?.name || req.user?.username || 'Administrator',
        email: req.user?.email || 'admin@example.com'
      }
    });
  } catch (error) {
    return next(error);
  }
};

export default {
  index
};
