import prisma from '../config/database.js';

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
  heading: 'University Library Contact Center',
  subheading: 'We are here to help with repository access, research assistance, and student services.',
  address: 'University Library Building\nJl. Akademia No. 1\nYogyakarta, Indonesia 55281',
  phone: '+62 274 1234 567',
  email: 'library@university.edu',
  hours: 'Monday – Friday\n08:00 – 16:00',
  mapUrl: 'https://www.google.com/maps'
});

let contactCache = null;

const fetchContactFromDatabase = async () => {
  const settings = await prisma.systemSetting.findMany({
    where: {
      settingKey: {
        in: Object.values(CONTACT_KEYS)
      }
    }
  });

  const lookup = new Map(settings.map((setting) => [setting.settingKey, setting.settingValue]));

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

const ensureCache = async () => {
  if (contactCache) {
    return contactCache;
  }

  try {
    contactCache = await fetchContactFromDatabase();
  } catch (error) {
    contactCache = { ...DEFAULT_CONTACT };
  }

  return contactCache;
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

export const getContactSettings = async () => {
  const cache = await ensureCache();
  return cache;
};

export const refreshContactSettings = async () => {
  contactCache = null;
  return ensureCache();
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
  getContactSettings,
  refreshContactSettings,
  updateContactSettings
};
