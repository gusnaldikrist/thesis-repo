import { Router } from '../utils/http.js';
import { requireStudent, requireAny } from '../middleware/role.js';

const router = Router();

router.get('/student/dashboard', requireStudent, (req, res, next) => {
  if (typeof res.renderWithLayout !== 'function') {
    return next(new Error('Layout middleware not initialized'));
  }

  return res.renderWithLayout(
    'student/dashboard',
    {
      title: 'Student Dashboard'
    },
    'layouts/student'
  );
});

router.get('/dashboard', requireAny, (req, res, next) => {
  const { role } = req.user;
  const destination = role === 'ADMIN' ? '/admin/dashboard' : '/student/dashboard';

  return res.redirect(destination);
});

export default router;
