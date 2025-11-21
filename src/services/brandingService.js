import fs from 'fs';
import path from 'path';

import prisma from '../config/database.js';
import logger from '../utils/logger.js';

const BRANDING_KEYS = Object.freeze({
  // System-facing identity name (brand of the application)
  universityName: 'branding.universityName',
  // University name used specifically in academic citations (BibTeX, inline citation, etc.)
  citationUniversityName: 'branding.citationUniversityName',
  motto: 'branding.motto',
  heroSubheading: 'branding.heroSubheading',
  logoPath: 'branding.logoPath',
  logoMime: 'branding.logoMime'
});

const DEFAULT_BRANDING = Object.freeze({
  // Default system identity (application name)
  universityName: 'SUAKA: Sistem Unggah-Akses Karya Akademik',
  // Default university name for citations; can be overridden via admin settings
  citationUniversityName: 'Universitas Suaka',
  motto:
    'Discover groundbreaking research across every faculty.',
  heroSubheading:
    'Explore approved theses, monitor trending research, and dive into scholarly works through a modern discovery experience.',
  logoUrl: null,
  logoMime: null
});

let brandingCache = null;

const normalizeLogoUrl = (storedPath) => {
  if (!storedPath) {
    return null;
  }
  const normalized = storedPath.replace(/^public[\\/]/, '').replace(/\\/g, '/');
  return `/${normalized.replace(/^\/+/, '')}`;
};

const convertToStoredPath = (publicPath) => {
  if (!publicPath) {
    return null;
  }
  const trimmed = publicPath.replace(/^\/+/, '').replace(/\\/g, '/');
  if (trimmed.startsWith('uploads/')) {
    return trimmed;
  }
  if (trimmed.startsWith('public/')) {
    return trimmed.replace(/^public\//, '');
  }
  return trimmed;
};

const fetchBrandingFromDatabase = async () => {
  const settings = await prisma.systemSetting.findMany({
    where: {
      settingKey: {
        in: Object.values(BRANDING_KEYS)
      }
    }
  });

  const lookup = new Map(settings.map((setting) => [setting.settingKey, setting.settingValue]));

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

const ensureCache = async () => {
  if (brandingCache) {
    return brandingCache;
  }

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

export const getBrandingSettings = async () => {
  const cache = await ensureCache();
  return cache.data;
};

export const refreshBrandingSettings = async () => {
  brandingCache = null;
  const cache = await ensureCache();
  return cache.data;
};

const deleteFileIfExists = async (storedPath) => {
  if (!storedPath) {
    return;
  }
  const absolutePath = path.resolve('public', storedPath);
  try {
    await fs.promises.unlink(absolutePath);
  } catch (error) {
    if (error && error.code !== 'ENOENT') {
      logger.warn?.('Failed to delete old branding asset', { path: absolutePath, message: error.message });
    }
  }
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
    const cache = await ensureCache();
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

export default {
  getBrandingSettings,
  refreshBrandingSettings,
  updateBrandingSettings
};
