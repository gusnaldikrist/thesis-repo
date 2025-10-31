import prisma from '../config/database.js';

const STATUS_PRESENTATION = {
  DRAFT: {
    label: 'Draft in Progress',
    description: 'Keep refining your thesis details before submitting it for review.',
    badgeClass: 'border border-amber-200 bg-amber-100 text-amber-800',
    accentClass: 'bg-amber-500'
  },
  PENDING: {
    label: 'Pending Review',
    description: 'Your thesis has been submitted and is waiting for the library team to review it.',
    badgeClass: 'border border-blue-200 bg-blue-100 text-blue-800',
    accentClass: 'bg-blue-500'
  },
  APPROVED: {
    label: 'Approved & Published',
    description: 'Congratulations! Your thesis has been approved and is now published in the repository.',
    badgeClass: 'border border-emerald-200 bg-emerald-100 text-emerald-800',
    accentClass: 'bg-emerald-500'
  },
  REJECTED: {
    label: 'Requires Revision',
    description: 'Review the notes from the library team and update your thesis before submitting again.',
    badgeClass: 'border border-rose-200 bg-rose-100 text-rose-800',
    accentClass: 'bg-rose-500'
  }
};

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const formatDateLabel = (value) => {
  if (!value) {
    return null;
  }

  try {
    return new Date(value).toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  } catch (error) {
    return new Date(value).toISOString();
  }
};

const buildTimeline = (thesis) => {
  if (!thesis) {
    return [];
  }

  const status = thesis.status || 'DRAFT';
  const submittedAtLabel = formatDateLabel(thesis.submittedAt);
  const reviewedAtLabel = formatDateLabel(thesis.reviewedAt || thesis.publishedAt);

  return [
    {
      key: 'submitted',
      title: 'Submitted',
      description:
        status === 'DRAFT'
          ? 'Complete your thesis information and submit it when everything is ready.'
          : 'Your thesis was submitted to the library team.',
      dateLabel: status === 'DRAFT' ? null : submittedAtLabel,
      completed: status !== 'DRAFT',
      current: status === 'DRAFT'
    },
    {
      key: 'review',
      title: 'Under Review',
      description:
        status === 'DRAFT'
          ? 'Submit your thesis to start the review process.'
          : 'The library team reviews formatting, metadata, and supporting documents.',
      dateLabel:
        status === 'APPROVED' || status === 'REJECTED'
          ? reviewedAtLabel
          : status === 'PENDING'
          ? 'In progress'
          : null,
      completed: status === 'APPROVED' || status === 'REJECTED',
      current: status === 'PENDING',
      available: status !== 'DRAFT'
    },
    {
      key: 'decision',
      title: status === 'REJECTED' ? 'Revision Needed' : 'Approved',
      description:
        status === 'REJECTED'
          ? 'Review the notes provided by the reviewer and resubmit after revisions.'
          : 'Your thesis is approved and available to the public.',
      dateLabel: status === 'APPROVED' || status === 'REJECTED' ? reviewedAtLabel : null,
      completed: status === 'APPROVED' || status === 'REJECTED',
      current: status === 'APPROVED' || status === 'REJECTED',
      isFinal: true,
      isRejected: status === 'REJECTED'
    }
  ];
};

export const dashboard = async (req, res, next) => {
  const render = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const studentId = req.user?.id;

  if (!studentId) {
    return next(new Error('Student information is missing from the session.'));
  }

  try {
    const thesis = await prisma.thesis.findFirst({
      where: { submitterId: studentId },
      include: {
        reviewer: {
          select: {
            name: true,
            username: true
          }
        },
        department: {
          select: {
            name: true
          }
        }
      },
      orderBy: {
        updatedAt: 'desc'
      }
    });

    const hasThesis = Boolean(thesis);
    const status = thesis?.status || 'DRAFT';
    const statusMeta = STATUS_PRESENTATION[status] || STATUS_PRESENTATION.DRAFT;

    const thesisViewModel = !thesis
      ? null
      : {
          id: thesis.id,
          title: thesis.title,
          department: thesis.department?.name || '—',
          status,
          statusLabel: statusMeta.label,
          statusDescription: statusMeta.description,
          badgeClass: statusMeta.badgeClass,
          accentClass: statusMeta.accentClass,
          submittedAtLabel: formatDateLabel(thesis.submittedAt),
          reviewedAtLabel: formatDateLabel(thesis.reviewedAt),
          reviewerNotes: thesis.reviewerNotes || null,
          reviewerName: thesis.reviewer?.name || thesis.reviewer?.username || null,
          publicUrl: status === 'APPROVED' ? `/theses/${thesis.id}` : null,
          continueUrl: '/student/submit',
          lastUpdatedLabel: formatDateLabel(thesis.updatedAt)
        };

    return render(
      'student/dashboard',
      {
        title: 'Student Dashboard',
        studentName: req.user?.name || req.user?.username || 'Student',
        hasThesis,
        hasSubmittedThesis: hasThesis,
        thesis: thesisViewModel,
        timeline: buildTimeline(thesis)
      },
      'layouts/student'
    );
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return render(
        'student/dashboard',
        {
          title: 'Student Dashboard',
          studentName: req.user?.name || req.user?.username || 'Student',
          hasThesis: false,
          hasSubmittedThesis: false,
          thesis: null,
          timeline: []
        },
        'layouts/student'
      );
    }

    return next(error);
  }
};

export default {
  dashboard
};
