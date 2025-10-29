import prisma from '../config/database.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const EMBARGO_STATUS = 'EMBARGOED';
const PUBLIC_STATUS = 'PUBLIC';

const getClient = () => prisma;

const releaseFiles = async (client, fileIds = []) => {
  if (!fileIds.length) {
    return { releasedCount: 0, releasedFiles: [] };
  }

  await client.thesisFile.updateMany({
    where: { id: { in: fileIds } },
    data: { accessLevel: PUBLIC_STATUS }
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

  return { releasedCount: releasedFiles.length, releasedFiles };
};

export const releaseExpiredEmbargoes = async () => {
  const client = getClient();

  if (!client?.thesisFile?.findMany) {
    return { releasedCount: 0, releasedFiles: [] };
  }

  const now = new Date();

  const performRelease = async (tx) => {
    const dueFiles = await tx.thesisFile.findMany({
      where: {
        accessLevel: EMBARGO_STATUS,
        embargoUntil: { lte: now }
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

    if (!file || file.accessLevel !== EMBARGO_STATUS) {
      return { released: false, file: null };
    }

    await tx.thesisFile.update({
      where: { id: fileId },
      data: { accessLevel: PUBLIC_STATUS }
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

export const getEmbargoedFiles = async () => {
  const client = getClient();

  if (!client?.thesisFile?.findMany) {
    return [];
  }

  try {
    return await client.thesisFile.findMany({
      where: { accessLevel: EMBARGO_STATUS },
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
