import { Router } from '../utils/http.js';
import { requireAny } from '../middleware/role.js';

const router = Router();

router.get('/dashboard', requireAny, (req, res) => {
  const role = req.user?.role;
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
  const destination = isAdmin ? '/admin/dashboard' : '/student/dashboard';

  return res.redirect(destination);
});

export default router;
