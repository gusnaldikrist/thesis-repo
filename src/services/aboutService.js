import prisma from '../config/database.js';

const ABOUT_KEYS = Object.freeze({
  heading: 'about.heading',
  content: 'about.content',
  services: 'about.services',
  legacyService1: 'about.service1',
  legacyService2: 'about.service2',
  legacyService3: 'about.service3'
});

const DEFAULT_ABOUT = Object.freeze({
  heading: 'About the University Thesis Repository',
  content:
    'The University Thesis Repository is maintained by the central library to preserve, index, and distribute scholarly works produced by our students and faculty. The service curates approved theses, facilitates discovery through advanced search, and offers on-site assistance for research consultations. Library staff ensure that every submission follows institutional guidelines and remains accessible to the academic community.',
  services: [
    'Preserving and indexing approved theses across all faculties.',
    'Providing advanced search, browse, and analytics tools for discovery.',
    'Supporting students and faculty with submission guidance and consultations.'
  ]
});

let aboutCache = null;

const parseServices = (rawValue, fallback) => {
  if (!rawValue) {
    return [...fallback];
  }

  try {
    const parsed = JSON.parse(rawValue);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean);
      return cleaned.length ? cleaned : [...fallback];
    }
  } catch (error) {
    // ignore and fallback
  }

  return [...fallback];
};

const fetchAboutFromDatabase = async () => {
  const settings = await prisma.systemSetting.findMany({
    where: {
      settingKey: {
        in: Object.values(ABOUT_KEYS)
      }
    }
  });

  const lookup = new Map(settings.map((setting) => [setting.settingKey, setting.settingValue]));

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

const ensureCache = async () => {
  if (aboutCache) {
    return aboutCache;
  }

  try {
    aboutCache = await fetchAboutFromDatabase();
  } catch (error) {
    aboutCache = { ...DEFAULT_ABOUT };
  }

  return aboutCache;
};

const upsertSetting = async (key, value) => {
  const existing = await prisma.systemSetting.findFirst({
    where: { settingKey: key }
  });

  if (existing) {
    return prisma.systemSetting.update({
      where: { id: existing.id },
      data: {
        settingValue: value,
        settingType: 'STRING',
        updatedAt: new Date()
      }
    });
  }

  return prisma.systemSetting.create({
    data: {
      settingKey: key,
      settingValue: value,
      settingType: 'STRING',
      description: null
    }
  });
};

export const getAboutSettings = async () => {
  const cache = await ensureCache();
  return cache;
};

export const refreshAboutSettings = async () => {
  aboutCache = null;
  return ensureCache();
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

export default {
  getAboutSettings,
  refreshAboutSettings,
  updateAboutSettings
};
