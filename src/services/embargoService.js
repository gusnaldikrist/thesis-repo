import prisma from '../config/database.js';
import { buildCacheKey, deleteCache } from './cacheService.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const EMBARGO_STATUS = 'EMBARGOED';
const RESTRICTED_STATUS = 'RESTRICTED';
const PUBLIC_STATUS = 'PUBLIC';
const EMBARGO_ELIGIBLE_STATUSES = Object.freeze([EMBARGO_STATUS, RESTRICTED_STATUS]);

const getClient = () => prisma;

const invalidateThesisCaches = async (files = []) => {
  const thesisIds = Array.from(
    new Set(
      files
        .map((file) => file?.thesisId)
        .filter((id) => typeof id === 'string' && id.length > 0)
    )
  );

  if (!thesisIds.length) {
    return;
  }

  // Fire-and-forget cache invalidation so it doesn't block user actions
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

  // Invalidate public thesis caches so embargo changes take effect shortly
  invalidateThesisCaches(releasedFiles);

  return { releasedCount: releasedFiles.length, releasedFiles };
};

/**
 * Release all thesis files whose embargo date has passed.
 * @returns {Promise<{releasedCount: number, releasedFiles: Array<{id: number, thesisId: number, fileType: string, embargoUntil: Date|null, embargoReason: string|null}>}>}
 * Resolves with a summary of files transitioned to public access.
 */
export const releaseExpiredEmbargoes = async () => {
  const client = getClient();

  if (!client?.thesisFile?.findMany) {
    return { releasedCount: 0, releasedFiles: [] };
  }

  const now = new Date();

  const performRelease = async (tx) => {
    const dueFiles = await tx.thesisFile.findMany({
      where: {
        accessLevel: { in: EMBARGO_ELIGIBLE_STATUSES },
        embargoUntil: { lte: now, not: null }
      },
      select: {
        id: true
      }
    });

    const fileIds = dueFiles.map((file) => file.id);
    return releaseFiles(tx, fileIds);
  };

  try {
    if (typeof client.$transaction === 'function') {
      return client.$transaction((tx) => performRelease(tx));
    }

    return performRelease(client);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return { releasedCount: 0, releasedFiles: [] };
    }

    throw error;
  }
};

/**
 * Release a specific thesis file from embargo immediately.
 * @param {number} fileId - Identifier of the thesis file to update.
 * @returns {Promise<{released: boolean, file: {id: number, thesisId: number, fileType: string, embargoUntil: Date|null, embargoReason: string|null} | null}>}
 * Indicates whether the file transitioned to public access.
 */
export const releaseEmbargoForFile = async (fileId) => {
  const client = getClient();

  if (!fileId || !client?.thesisFile?.findUnique) {
    return { released: false, file: null };
  }

  const performRelease = async (tx) => {
    const file = await tx.thesisFile.findUnique({
      where: { id: fileId },
      select: {
        id: true,
        accessLevel: true
      }
    });

    if (!file || !EMBARGO_ELIGIBLE_STATUSES.includes(file.accessLevel)) {
      return { released: false, file: null };
    }

    await tx.thesisFile.update({
      where: { id: fileId },
      data: {
        accessLevel: PUBLIC_STATUS,
        embargoUntil: null,
        embargoReason: null
      }
    });

    const releasedFile = await tx.thesisFile.findUnique({
      where: { id: fileId },
      select: {
        id: true,
        thesisId: true,
        fileType: true,
        embargoUntil: true,
        embargoReason: true
      }
    });

    // Invalidate public thesis cache for this thesis so access level is refreshed
    if (releasedFile?.thesisId) {
      invalidateThesisCaches([releasedFile]);
    }

    return { released: true, file: releasedFile };
  };

  try {
    if (typeof client.$transaction === 'function') {
      return client.$transaction((tx) => performRelease(tx));
    }

    return performRelease(client);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return { released: false, file: null };
    }

    throw error;
  }
};

/**
 * Retrieve the list of currently embargoed files with thesis context.
 * @returns {Promise<Array<object>>} Array of embargoed file records enriched with thesis/faculty metadata.
 */
export const getEmbargoedFiles = async () => {
  const client = getClient();

  if (!client?.thesisFile?.findMany) {
    return [];
  }

  try {
    return await client.thesisFile.findMany({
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
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return [];
    }

    throw error;
  }
};

export default {
  releaseExpiredEmbargoes,
  releaseEmbargoForFile,
  getEmbargoedFiles
};
