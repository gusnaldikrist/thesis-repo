import prisma from '../config/database.js';
import { buildCacheKey, deleteCache } from './cacheService.js';

const EMBARGO_STATUS = 'EMBARGOED';
const RESTRICTED_STATUS = 'RESTRICTED';
const PUBLIC_STATUS = 'PUBLIC';
const EMBARGO_ELIGIBLE_STATUSES = Object.freeze([EMBARGO_STATUS, RESTRICTED_STATUS]);

const invalidateThesisCaches = async (files = []) => {
  const thesisIds = Array.from(
    new Set(
      files
        .map((file) => file?.thesisId)
        .filter((id) => typeof id === 'string' && id.length > 0)
    )
  );

  if (!thesisIds.length) return;

  Promise.resolve()
    .then(() =>
      Promise.all(
        thesisIds.map((thesisId) => deleteCache(buildCacheKey('thesis', thesisId)))
      )
    )
    .catch(() => {});
};

const releaseFiles = async (client, fileIds = []) => {
  if (!fileIds.length) {
    return { releasedCount: 0, releasedFiles: [] };
  }

  await client.thesisFile.updateMany({
    where: { id: { in: fileIds } },
    data: {
      accessLevel: PUBLIC_STATUS,
      embargoUntil: null,
      embargoReason: null
    }
  });

  const releasedFiles = await client.thesisFile.findMany({
    where: { id: { in: fileIds } },
    select: {
      id: true,
      thesisId: true,
      fileType: true,
      embargoUntil: true,
      embargoReason: true
    }
  });

  invalidateThesisCaches(releasedFiles);
  return { releasedCount: releasedFiles.length, releasedFiles };
};

export const releaseExpiredEmbargoes = async () => {
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const dueFiles = await tx.thesisFile.findMany({
      where: {
        accessLevel: { in: EMBARGO_ELIGIBLE_STATUSES },
        embargoUntil: { lte: now, not: null }
      },
      select: { id: true }
    });

    const fileIds = dueFiles.map((file) => file.id);
    return releaseFiles(tx, fileIds);
  });
};

export const releaseEmbargoForFile = async (fileId) => {
  if (!fileId) {
    return { released: false, file: null };
  }

  return prisma.$transaction(async (tx) => {
    const file = await tx.thesisFile.findUnique({
      where: { id: fileId },
      select: { id: true, accessLevel: true }
    });

    if (!file || !EMBARGO_ELIGIBLE_STATUSES.includes(file.accessLevel)) {
      return { released: false, file: null };
    }

    const releasedFile = await tx.thesisFile.update({
      where: { id: fileId },
      data: {
        accessLevel: PUBLIC_STATUS,
        embargoUntil: null,
        embargoReason: null
      },
      select: {
        id: true,
        thesisId: true,
        fileType: true,
        embargoUntil: true,
        embargoReason: true
      }
    });

    if (releasedFile?.thesisId) {
      invalidateThesisCaches([releasedFile]);
    }

    return { released: true, file: releasedFile };
  });
};

export const getEmbargoedFiles = async () => {
  return prisma.thesisFile.findMany({
    where: { accessLevel: { in: EMBARGO_ELIGIBLE_STATUSES } },
    include: {
      thesis: {
        select: {
          id: true,
          title: true,
          titleEn: true,
          authorName: true,
          studentId: true,
          graduationYear: true,
          department: {
            select: {
              id: true,
              name: true,
              faculty: {
                select: { id: true, name: true }
              }
            }
          }
        }
      }
    },
    orderBy: [
      { embargoUntil: 'asc' },
      { updatedAt: 'desc' }
    ]
  });
};

export default {
  releaseExpiredEmbargoes,
  releaseEmbargoForFile,
  getEmbargoedFiles
};
