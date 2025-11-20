import fs from 'fs';
import path from 'path';

import { optionalDefaultImport } from '../utils/moduleLoader.js';
import { getBrandingSettings, updateBrandingSettings } from '../services/brandingService.js';
import { getContactSettings, updateContactSettings } from '../services/contactService.js';
import { getAboutSettings, updateAboutSettings } from '../services/aboutService.js';
import { validateImage } from '../utils/fileHandler.js';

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

const buildCommonPayload = async (req, extra = {}) => {
  const [branding, contact, about] = await Promise.all([getBrandingSettings(), getContactSettings(), getAboutSettings()]);

  const {
    brandingForm: extraBrandingForm,
    contactForm: extraContactForm,
    aboutForm: extraAboutForm,
    brandingErrors: extraBrandingErrors,
    contactErrors: extraContactErrors,
    aboutErrors: extraAboutErrors,
    ...restExtras
  } = extra || {};

  const baseBrandingForm = {
    universityName: branding.universityName,
    citationUniversityName: branding.citationUniversityName,
    motto: branding.motto,
    heroSubheading: branding.heroSubheading
  };

  const baseContactForm = {
    heading: contact.heading,
    subheading: contact.subheading,
    address: contact.address,
    phone: contact.phone,
    email: contact.email,
    hours: contact.hours,
    mapUrl: contact.mapUrl
  };

  const baseAboutForm = {
    heading: about.heading,
    content: about.content,
    servicesRaw: Array.isArray(about.services) ? about.services.join('\n') : ''
  };

  return {
    branding,
    contact,
    about,
    environment: {
      node: process.version,
      platform: process.platform,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    },
    user: {
      name: req.user?.name || req.user?.username || 'Administrator',
      email: req.user?.email || 'admin@example.com'
    },
    brandingForm: { ...baseBrandingForm, ...(extraBrandingForm || {}) },
    contactForm: { ...baseContactForm, ...(extraContactForm || {}) },
    aboutForm: { ...baseAboutForm, ...(extraAboutForm || {}) },
    brandingErrors: extraBrandingErrors || {},
    contactErrors: extraContactErrors || {},
    aboutErrors: extraAboutErrors || {},
    ...restExtras
  };
};

export const index = async (req, res, next) => {
  try {
    return renderWithLayout(res, 'admin/settings/index', await buildCommonPayload(req));
  } catch (error) {
    return next(error);
  }
};

const multerModule = await optionalDefaultImport('multer', () => import('../utils/stubs/multer.js'));
const multer = multerModule?.default ?? multerModule;

const BRANDING_TEMP_DIR = path.resolve('public', 'uploads', 'branding', 'temp');
const BRANDING_UPLOAD_DIR = path.resolve('public', 'uploads', 'branding');

if (!fs.existsSync(BRANDING_TEMP_DIR)) {
  fs.mkdirSync(BRANDING_TEMP_DIR, { recursive: true, mode: 0o750 });
}

if (!fs.existsSync(BRANDING_UPLOAD_DIR)) {
  fs.mkdirSync(BRANDING_UPLOAD_DIR, { recursive: true, mode: 0o750 });
}

const sanitizeFilename = (value) => {
  if (!value) {
    return 'branding-logo';
  }
  return path.basename(value).replace(/[^a-zA-Z0-9_.-]+/g, '-');
};

const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, BRANDING_TEMP_DIR);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const sanitized = sanitizeFilename(file.originalname || 'branding-logo');
    cb(null, `${timestamp}-${sanitized}`);
  }
});

const allowedImageMimeTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml']);

const imageFileFilter = (req, file, cb) => {
  if (!file) {
    return cb(null, true);
  }

  const mimeAllowed = allowedImageMimeTypes.has((file.mimetype || '').toLowerCase());
  const hasValidExtension = typeof file.originalname === 'string' && /\.(png|jpe?g|svg)$/i.test(file.originalname);

  if (!mimeAllowed && !hasValidExtension) {
    const error = new Error('Only PNG, JPG, or SVG files are allowed.');
    error.code = 'UNSUPPORTED_TYPE';
    return cb(error);
  }

  return cb(null, true);
};

export const uploadBrandingLogo = multer({
  storage: imageStorage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024
  }
}).single('logo');

const removeFileIfExists = async (filePath) => {
  if (!filePath) {
    return;
  }

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error && error.code !== 'ENOENT') {
      // Silently ignore to avoid blocking UX
    }
  }
};

const normalizeBrandingForm = (body) => ({
  universityName: typeof body?.universityName === 'string' ? body.universityName.trim() : '',
  citationUniversityName:
    typeof body?.citationUniversityName === 'string' ? body.citationUniversityName.trim() : '',
  motto: typeof body?.motto === 'string' ? body.motto.trim() : '',
  heroSubheading: typeof body?.heroSubheading === 'string' ? body.heroSubheading.trim() : ''
});

const extractExtension = (filename, mimetype) => {
  const extFromName = typeof filename === 'string' ? path.extname(filename).toLowerCase() : '';
  if (extFromName) {
    return extFromName;
  }

  switch ((mimetype || '').toLowerCase()) {
    case 'image/png':
      return '.png';
    case 'image/jpeg':
    case 'image/jpg':
      return '.jpg';
    case 'image/svg+xml':
      return '.svg';
    default:
      return '.png';
  }
};

export const updateBranding = async (req, res, next) => {
  let pendingLogo = null;

  try {
    const brandingForm = normalizeBrandingForm(req.body || {});
    const errors = {};

    if (!brandingForm.universityName) {
      errors.universityName = 'System identity name is required.';
    }

    if (!brandingForm.citationUniversityName) {
      errors.citationUniversityName = 'University name for citation is required.';
    }

    if (!brandingForm.motto) {
      errors.motto = 'Motto is required.';
    }

    if (!brandingForm.heroSubheading) {
      errors.heroSubheading = 'Subheading is required.';
    }

    if (req.file) {
      pendingLogo = {
        tempPath: req.file.path,
        originalName: req.file.originalname,
        mimetype: req.file.mimetype || null
      };
    }

    if (Object.keys(errors).length > 0) {
      if (pendingLogo) {
        await removeFileIfExists(pendingLogo.tempPath);
      }

      return renderWithLayout(
        res,
        'admin/settings/index',
        await buildCommonPayload(req, {
          brandingErrors: errors,
          brandingForm
        })
      );
    }

    let storedPath = null;
    let logoMime = null;

    if (pendingLogo) {
      // Validate image magic bytes for security
      const isValidImage = await validateImage(pendingLogo.tempPath, pendingLogo.mimetype);
      if (!isValidImage) {
        await removeFileIfExists(pendingLogo.tempPath);
        errors.logo = 'Invalid image file. The file type does not match its content.';

        return renderWithLayout(
          res,
          'admin/settings/index',
          await buildCommonPayload(req, {
            brandingErrors: errors,
            brandingForm
          })
        );
      }

      const extension = extractExtension(pendingLogo.originalName, pendingLogo.mimetype);
      const finalFilename = `logo-${Date.now()}${extension}`;
      const finalAbsolutePath = path.join(BRANDING_UPLOAD_DIR, finalFilename);

      await fs.promises.rename(pendingLogo.tempPath, finalAbsolutePath);
      await fs.promises.chmod(finalAbsolutePath, 0o640).catch(() => {});

      storedPath = path.join('uploads', 'branding', finalFilename).replace(/\\/g, '/');
      logoMime = pendingLogo.mimetype || null;
      pendingLogo.finalStoredAbsolutePath = finalAbsolutePath;
    }

    const updatedBranding = await updateBrandingSettings({
      universityName: brandingForm.universityName,
      citationUniversityName: brandingForm.citationUniversityName,
      motto: brandingForm.motto,
      heroSubheading: brandingForm.heroSubheading,
      logoPath: storedPath,
      logoMime
    });

    if (req.session) {
      req.session.flash = {
        success: 'Branding settings updated successfully.'
      };
    }

    res.locals.branding = updatedBranding;

    return res.redirect('/admin/settings');
  } catch (error) {
    if (pendingLogo?.finalStoredAbsolutePath) {
      await removeFileIfExists(pendingLogo.finalStoredAbsolutePath);
    } else if (pendingLogo?.tempPath) {
      await removeFileIfExists(pendingLogo.tempPath);
    } else if (req.file?.path) {
      await removeFileIfExists(req.file.path);
    }

    return next(error);
  }
};

const normalizeContactForm = (body) => ({
  heading: typeof body?.heading === 'string' ? body.heading.trim() : '',
  subheading: typeof body?.subheading === 'string' ? body.subheading.trim() : '',
  address: typeof body?.address === 'string' ? body.address.trim() : '',
  phone: typeof body?.phone === 'string' ? body.phone.trim() : '',
  email: typeof body?.email === 'string' ? body.email.trim() : '',
  hours: typeof body?.hours === 'string' ? body.hours.trim() : '',
  mapUrl: typeof body?.mapUrl === 'string' ? body.mapUrl.trim() : ''
});

const isValidEmail = (value) => {
  if (typeof value !== 'string') return false;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(value);
};

const normalizeAboutForm = (body) => {
  const servicesRaw = typeof body?.services === 'string' ? body.services : '';
  const services = servicesRaw
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);

  return {
    heading: typeof body?.heading === 'string' ? body.heading.trim() : '',
    content: typeof body?.content === 'string' ? body.content.trim() : '',
    services,
    servicesRaw: servicesRaw
  };
};

export const updateContact = async (req, res, next) => {
  try {
    const contactForm = normalizeContactForm(req.body || {});
    const errors = {};

    if (!contactForm.address) {
      errors.address = 'Address is required.';
    }

    if (!contactForm.phone) {
      errors.phone = 'Phone number is required.';
    }

    if (!contactForm.email) {
      errors.email = 'Email is required.';
    } else if (!isValidEmail(contactForm.email)) {
      errors.email = 'Enter a valid email address.';
    }

    if (contactForm.mapUrl && !/^https?:\/\//i.test(contactForm.mapUrl)) {
      errors.mapUrl = 'Enter a valid map URL starting with http or https.';
    }

    if (Object.keys(errors).length > 0) {
      return renderWithLayout(
        res,
        'admin/settings/index',
        await buildCommonPayload(req, {
          contactErrors: errors,
          contactForm
        })
      );
    }

    await updateContactSettings(contactForm);

    if (req.session) {
      req.session.flash = {
        success: 'Contact information updated successfully.'
      };
    }

    return res.redirect('/admin/settings');
  } catch (error) {
    return next(error);
  }
};

export const updateAbout = async (req, res, next) => {
  try {
    const aboutForm = normalizeAboutForm(req.body || {});
    const errors = {};

    if (!aboutForm.heading) {
      errors.heading = 'Heading is required.';
    }

    if (!aboutForm.content) {
      errors.content = 'Description is required.';
    }

    if (Object.keys(errors).length > 0) {
    return renderWithLayout(
      res,
      'admin/settings/index',
      await buildCommonPayload(req, {
        aboutErrors: errors,
        aboutForm: {
          heading: aboutForm.heading,
          content: aboutForm.content,
          servicesRaw: aboutForm.servicesRaw
        }
      })
    );
    }

    await updateAboutSettings({
      heading: aboutForm.heading,
      content: aboutForm.content,
      services: aboutForm.services
    });

    if (req.session) {
      req.session.flash = {
        success: 'About page content updated successfully.'
      };
    }

    return res.redirect('/admin/settings');
  } catch (error) {
    return next(error);
  }
};

export default {
  index,
  updateBranding,
  updateContact,
  updateAbout
};
