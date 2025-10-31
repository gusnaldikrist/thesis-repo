import prisma from '../config/database.js';

const THESIS_STATUSES = ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED'];

const formatDateLabel = (value) => {
  if (!value) {
    return '—';
  }

  try {
    return new Date(value).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (error) {
    return '—';
  }
};

const formatStatusLabel = (status) => {
  if (!status) {
    return 'Unknown';
  }

  return status
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

export const index = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  const rawStatus = typeof req.query?.status === 'string' ? req.query.status.toUpperCase() : '';
  const searchTerm = typeof req.query?.search === 'string' ? req.query.search.trim() : '';

  const where = {};

  if (rawStatus && THESIS_STATUSES.includes(rawStatus)) {
    where.status = rawStatus;
  }

  if (searchTerm) {
    const query = searchTerm.replace(/\s+/g, ' ').trim();
    where.OR = [
      { title: { contains: query, mode: 'insensitive' } },
      { authorName: { contains: query, mode: 'insensitive' } },
      { studentId: { contains: query, mode: 'insensitive' } },
      { submitter: { is: { name: { contains: query, mode: 'insensitive' } } } },
      { submitter: { is: { username: { contains: query, mode: 'insensitive' } } } },
      { submitter: { is: { email: { contains: query, mode: 'insensitive' } } } }
    ];
  }

  try {
    const [theses, groupedStatuses] = await Promise.all([
      prisma.thesis.findMany({
        where,
        include: {
          department: {
            select: {
              name: true,
              faculty: {
                select: {
                  name: true
                }
              }
            }
          },
          submitter: {
            select: {
              name: true,
              username: true,
              email: true
            }
          }
        },
        orderBy: [
          { submittedAt: 'desc' },
          { updatedAt: 'desc' }
        ],
        take: 100
      }),
      prisma.thesis.groupBy({
        by: ['status'],
        _count: {
          status: true
        }
      })
    ]);

    const statusCounts = THESIS_STATUSES.map((status) => {
      const entry = groupedStatuses.find((group) => group.status === status);
      return {
        status,
        label: formatStatusLabel(status),
        count: entry?._count?.status ?? 0
      };
    });

    const formattedTheses = theses.map((thesis) => ({
      id: thesis.id,
      title: thesis.title,
      status: thesis.status,
      statusLabel: formatStatusLabel(thesis.status),
      authorName: thesis.authorName || 'Unknown Student',
      studentId: thesis.studentId || '—',
      submitterName: thesis.submitter?.name || thesis.submitter?.username || 'Unknown User',
      submitterEmail: thesis.submitter?.email || null,
      departmentName: thesis.department?.name || '—',
      facultyName: thesis.department?.faculty?.name || null,
      submittedAt: thesis.submittedAt,
      submittedAtLabel: formatDateLabel(thesis.submittedAt),
      updatedAtLabel: formatDateLabel(thesis.updatedAt),
      viewCount: thesis.viewCount ?? 0,
      downloadCount: thesis.downloadCount ?? 0
    }));

    const totalTheses = statusCounts.reduce((accumulator, entry) => accumulator + entry.count, 0);

    return layoutRenderer(
      'admin/theses/index',
      {
        title: 'Thesis Management',
        pageTitle: 'Thesis Management',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Thesis Management', href: '/admin/theses' }
        ],
        statusOptions: statusCounts,
        filterStatus: THESIS_STATUSES.includes(rawStatus) ? rawStatus : '',
        searchTerm,
        theses: formattedTheses,
        totalTheses
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export default {
  index
};
