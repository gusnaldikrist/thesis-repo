import { Router } from '../utils/http.js';
import { requireAny } from '../middleware/role.js';

const router = Router();

router.get('/dashboard', requireAny, (req, res) => {
  const destination = req.user?.role === 'ADMIN' ? '/admin/dashboard' : '/student/dashboard';

  return res.redirect(destination);
});

export default router;
