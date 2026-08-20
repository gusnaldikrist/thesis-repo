import fs from 'fs';
import path from 'path';
import prisma from '../config/database.js';
import logger from '../utils/logger.js';

// ==========================================
// 1. Generic Settings Helpers
// ==========================================

const upsertSetting = async (key, value, type = 'STRING') => {
  const existing = await prisma.systemSetting.findFirst({
    where: { settingKey: key }
  });

  if (existing) {
    return prisma.systemSetting.update({
      where: { id: existing.id },
      data: {
        settingValue: value,
        settingType: type,
        updatedAt: new Date()
      }
    });
  }

  return prisma.systemSetting.create({
    data: {
      settingKey: key,
      settingValue: value,
      settingType: type,
      description: null
    }
  });
};

const fetchSettingsMap = async (keys) => {
  const settings = await prisma.systemSetting.findMany({
    where: {
      settingKey: {
        in: Object.values(keys)
      }
    }
  });
  return new Map(settings.map((s) => [s.settingKey, s.settingValue]));
};

// ==========================================
// 2. Branding Settings
// ==========================================

const BRANDING_KEYS = Object.freeze({
  universityName: 'branding.universityName',
  citationUniversityName: 'branding.citationUniversityName',
  motto: 'branding.motto',
  heroSubheading: 'branding.heroSubheading',
  logoPath: 'branding.logoPath',
  logoMime: 'branding.logoMime'
});

const DEFAULT_BRANDING = Object.freeze({
  universityName: 'SUAKA: Sistem Unggah-Akses Karya Akademik',
  citationUniversityName: 'Universitas Suaka',
  motto: 'Discover groundbreaking research across every faculty.',
  heroSubheading:
    'Explore approved theses, monitor trending research, and dive into scholarly works through a modern discovery experience.',
  logoUrl: null,
  logoMime: null
});

let brandingCache = null;

const normalizeLogoUrl = (storedPath) => {
  if (!storedPath) return null;
  const normalized = storedPath.replace(/^public[\\/]/, '').replace(/\\/g, '/');
  return `/${normalized.replace(/^\/+/, '')}`;
};

const convertToStoredPath = (publicPath) => {
  if (!publicPath) return null;
  const trimmed = publicPath.replace(/^\/+/, '').replace(/\\/g, '/');
  if (trimmed.startsWith('uploads/')) return trimmed;
  if (trimmed.startsWith('public/')) return trimmed.replace(/^public\//, '');
  return trimmed;
};

const deleteFileIfExists = async (storedPath) => {
  if (!storedPath) return;
  const absolutePath = path.resolve('public', storedPath);
  try {
    await fs.promises.unlink(absolutePath);
  } catch (error) {
    if (error && error.code !== 'ENOENT') {
      logger.warn?.('Failed to delete old branding asset', { path: absolutePath, message: error.message });
    }
  }
};

const fetchBrandingFromDatabase = async () => {
  const lookup = await fetchSettingsMap(BRANDING_KEYS);
  const storedLogoPath = lookup.get(BRANDING_KEYS.logoPath) || null;
  const logoPath = convertToStoredPath(storedLogoPath);

  return {
    data: {
      universityName: lookup.get(BRANDING_KEYS.universityName) || DEFAULT_BRANDING.universityName,
      citationUniversityName:
        lookup.get(BRANDING_KEYS.citationUniversityName) || DEFAULT_BRANDING.citationUniversityName,
      motto: lookup.get(BRANDING_KEYS.motto) || DEFAULT_BRANDING.motto,
      heroSubheading: lookup.get(BRANDING_KEYS.heroSubheading) || DEFAULT_BRANDING.heroSubheading,
      logoUrl: logoPath ? normalizeLogoUrl(logoPath) : null,
      logoMime: lookup.get(BRANDING_KEYS.logoMime) || null
    },
    storedLogoPath: logoPath
  };
};

const ensureBrandingCache = async () => {
  if (brandingCache) return brandingCache;
  try {
    brandingCache = await fetchBrandingFromDatabase();
  } catch (error) {
    logger.error?.('Failed to load branding settings', { message: error?.message });
    brandingCache = {
      data: { ...DEFAULT_BRANDING },
      storedLogoPath: null
    };
  }
  return brandingCache;
};

export const getBrandingSettings = async () => {
  const cache = await ensureBrandingCache();
  return cache.data;
};

export const refreshBrandingSettings = async () => {
  brandingCache = null;
  const cache = await ensureBrandingCache();
  return cache.data;
};

export const updateBrandingSettings = async ({
  universityName,
  citationUniversityName,
  motto,
  heroSubheading,
  logoPath,
  logoMime
}) => {
  const trimmedName = typeof universityName === 'string' ? universityName.trim() : '';
  const trimmedCitationName =
    typeof citationUniversityName === 'string' ? citationUniversityName.trim() : '';
  const trimmedMotto = typeof motto === 'string' ? motto.trim() : '';
  const trimmedHero = typeof heroSubheading === 'string' ? heroSubheading.trim() : '';

  const operations = [
    upsertSetting(BRANDING_KEYS.universityName, trimmedName || DEFAULT_BRANDING.universityName),
    upsertSetting(
      BRANDING_KEYS.citationUniversityName,
      trimmedCitationName || DEFAULT_BRANDING.citationUniversityName
    ),
    upsertSetting(BRANDING_KEYS.motto, trimmedMotto || DEFAULT_BRANDING.motto),
    upsertSetting(BRANDING_KEYS.heroSubheading, trimmedHero || DEFAULT_BRANDING.heroSubheading)
  ];

  let previousLogoPath = null;
  if (logoPath) {
    const cache = await ensureBrandingCache();
    previousLogoPath = cache.storedLogoPath;
    operations.push(upsertSetting(BRANDING_KEYS.logoPath, convertToStoredPath(logoPath)));
    operations.push(upsertSetting(BRANDING_KEYS.logoMime, logoMime || 'image/png', 'STRING'));
  }

  await Promise.all(operations);

  if (logoPath && previousLogoPath && previousLogoPath !== convertToStoredPath(logoPath)) {
    await deleteFileIfExists(previousLogoPath);
  }

  return refreshBrandingSettings();
};

// ==========================================
// 3. About Settings
// ==========================================

const ABOUT_KEYS = Object.freeze({
  heading: 'about.heading',
  content: 'about.content',
  services: 'about.services',
  legacyService1: 'about.service1',
  legacyService2: 'about.service2',
  legacyService3: 'about.service3'
});

const DEFAULT_ABOUT = Object.freeze({
  heading: 'About SUAKA',
  content:
    'Suaka diambil dari makna KBBI yaitu tempat berlindung, merupakan sistem manajemen karya akademik yang melindungi dan menyimpan karya akademik. Sistem ini memudahkan publikasi dan akses karya ilmiah bagi mahasiswa, dosen, dan masyarakat luas.',
  services: [
    'Preserving and indexing approved theses across all faculties.',
    'Providing advanced search, browse, and analytics tools for discovery.',
    'Supporting students and faculty with submission guidance and consultations.'
  ]
});

let aboutCache = null;

const parseServices = (rawValue, fallback) => {
  if (!rawValue) return [...fallback];
  try {
    const parsed = JSON.parse(rawValue);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean);
      return cleaned.length ? cleaned : [...fallback];
    }
  } catch {
    // fallback
  }
  return [...fallback];
};

const fetchAboutFromDatabase = async () => {
  const lookup = await fetchSettingsMap(ABOUT_KEYS);

  const services = parseServices(
    lookup.get(ABOUT_KEYS.services),
    [
      lookup.get(ABOUT_KEYS.legacyService1),
      lookup.get(ABOUT_KEYS.legacyService2),
      lookup.get(ABOUT_KEYS.legacyService3)
    ].filter(Boolean).length
      ? [
          lookup.get(ABOUT_KEYS.legacyService1),
          lookup.get(ABOUT_KEYS.legacyService2),
          lookup.get(ABOUT_KEYS.legacyService3)
        ]
      : DEFAULT_ABOUT.services
  );

  return {
    heading: lookup.get(ABOUT_KEYS.heading) || DEFAULT_ABOUT.heading,
    content: lookup.get(ABOUT_KEYS.content) || DEFAULT_ABOUT.content,
    services
  };
};

const ensureAboutCache = async () => {
  if (aboutCache) return aboutCache;
  try {
    aboutCache = await fetchAboutFromDatabase();
  } catch {
    aboutCache = { ...DEFAULT_ABOUT };
  }
  return aboutCache;
};

export const getAboutSettings = async () => {
  return ensureAboutCache();
};

export const refreshAboutSettings = async () => {
  aboutCache = null;
  return ensureAboutCache();
};

export const updateAboutSettings = async ({ heading, content, services }) => {
  const sanitizedHeading = typeof heading === 'string' ? heading.trim() : '';
  const sanitizedContent = typeof content === 'string' ? content.trim() : '';
  const sanitizedServices = Array.isArray(services)
    ? services.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean)
    : [];

  await Promise.all([
    upsertSetting(ABOUT_KEYS.heading, sanitizedHeading || DEFAULT_ABOUT.heading),
    upsertSetting(ABOUT_KEYS.content, sanitizedContent || DEFAULT_ABOUT.content),
    upsertSetting(
      ABOUT_KEYS.services,
      JSON.stringify(sanitizedServices.length ? sanitizedServices : DEFAULT_ABOUT.services)
    )
  ]);

  return refreshAboutSettings();
};

// ==========================================
// 4. Contact Settings
// ==========================================

const CONTACT_KEYS = Object.freeze({
  heading: 'contact.heading',
  subheading: 'contact.subheading',
  address: 'contact.address',
  phone: 'contact.phone',
  email: 'contact.email',
  hours: 'contact.hours',
  mapUrl: 'contact.mapUrl'
});

const DEFAULT_CONTACT = Object.freeze({
  heading: 'Universitas Suaka Contact Center',
  subheading: 'We are here to help with repository access, research assistance, and student services.',
  address: 'Jl. Ezra Antonius',
  phone: '+6281234567890',
  email: 'gusnaldikrist@gmail.com',
  hours: 'Monday – Friday\n08:00 – 16:00',
  mapUrl: 'https://www.google.com/maps'
});

let contactCache = null;

const fetchContactFromDatabase = async () => {
  const lookup = await fetchSettingsMap(CONTACT_KEYS);

  return {
    heading: lookup.get(CONTACT_KEYS.heading) || DEFAULT_CONTACT.heading,
    subheading: lookup.get(CONTACT_KEYS.subheading) || DEFAULT_CONTACT.subheading,
    address: lookup.get(CONTACT_KEYS.address) || DEFAULT_CONTACT.address,
    phone: lookup.get(CONTACT_KEYS.phone) || DEFAULT_CONTACT.phone,
    email: lookup.get(CONTACT_KEYS.email) || DEFAULT_CONTACT.email,
    hours: lookup.get(CONTACT_KEYS.hours) || DEFAULT_CONTACT.hours,
    mapUrl: lookup.get(CONTACT_KEYS.mapUrl) || DEFAULT_CONTACT.mapUrl
  };
};

const ensureContactCache = async () => {
  if (contactCache) return contactCache;
  try {
    contactCache = await fetchContactFromDatabase();
  } catch {
    contactCache = { ...DEFAULT_CONTACT };
  }
  return contactCache;
};

export const getContactSettings = async () => {
  return ensureContactCache();
};

export const refreshContactSettings = async () => {
  contactCache = null;
  return ensureContactCache();
};

export const updateContactSettings = async ({
  heading,
  subheading,
  address,
  phone,
  email,
  hours,
  mapUrl
}) => {
  const sanitized = {
    heading: typeof heading === 'string' ? heading.trim() : '',
    subheading: typeof subheading === 'string' ? subheading.trim() : '',
    address: typeof address === 'string' ? address.trim() : '',
    phone: typeof phone === 'string' ? phone.trim() : '',
    email: typeof email === 'string' ? email.trim() : '',
    hours: typeof hours === 'string' ? hours.trim() : '',
    mapUrl: typeof mapUrl === 'string' ? mapUrl.trim() : ''
  };

  await Promise.all([
    upsertSetting(CONTACT_KEYS.heading, sanitized.heading || DEFAULT_CONTACT.heading),
    upsertSetting(CONTACT_KEYS.subheading, sanitized.subheading || DEFAULT_CONTACT.subheading),
    upsertSetting(CONTACT_KEYS.address, sanitized.address || DEFAULT_CONTACT.address),
    upsertSetting(CONTACT_KEYS.phone, sanitized.phone || DEFAULT_CONTACT.phone),
    upsertSetting(CONTACT_KEYS.email, sanitized.email || DEFAULT_CONTACT.email),
    upsertSetting(CONTACT_KEYS.hours, sanitized.hours || DEFAULT_CONTACT.hours),
    upsertSetting(CONTACT_KEYS.mapUrl, sanitized.mapUrl || DEFAULT_CONTACT.mapUrl)
  ]);

  return refreshContactSettings();
};

export default {
  getBrandingSettings,
  refreshBrandingSettings,
  updateBrandingSettings,
  getAboutSettings,
  refreshAboutSettings,
  updateAboutSettings,
  getContactSettings,
  refreshContactSettings,
  updateContactSettings
};
