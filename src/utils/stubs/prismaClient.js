const createRejectingProxy = (resource) =>
  new Proxy(
    {},
    {
      get: () => async () => {
        throw new Error(
          `${resource} is unavailable because @prisma/client is not installed. ` +
            'Install dependencies to enable database access.'
        );
      },
    }
  );

class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get: (target, prop) => {
        if (prop === '$disconnect' || prop === '$connect') {
          return async () => {};
        }
        if (!target[prop]) {
          target[prop] = createRejectingProxy(`Prisma model '${String(prop)}'`);
        }
        return target[prop];
      },
    });
  }
}

export { PrismaClient };

export const UserRole = {
  ADMIN: 'ADMIN',
  STUDENT: 'STUDENT',
};

export const ThesisStatus = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
};

export const ThesisFileType = {
  COVER: 'COVER',
  CHAPTER_1: 'CHAPTER_1',
  CHAPTER_2: 'CHAPTER_2',
  CHAPTER_3: 'CHAPTER_3',
  CHAPTER_4: 'CHAPTER_4',
  CHAPTER_5: 'CHAPTER_5',
  BIBLIOGRAPHY: 'BIBLIOGRAPHY',
  APPENDIX: 'APPENDIX',
  OTHER: 'OTHER',
};

export const FileAccessLevel = {
  PUBLIC: 'PUBLIC',
  EMBARGOED: 'EMBARGOED',
  RESTRICTED: 'RESTRICTED',
};

export const StatisticEventType = {
  VIEW: 'VIEW',
  DOWNLOAD: 'DOWNLOAD',
  METADATA_EXPORT: 'METADATA_EXPORT',
};

export default {
  PrismaClient,
  UserRole,
  ThesisStatus,
  ThesisFileType,
  FileAccessLevel,
  StatisticEventType,
};
