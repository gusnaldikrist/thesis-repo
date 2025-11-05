import { Router } from '../utils/http.js';
import { requireAdmin } from '../middleware/role.js';

const router = Router();

router.get('/dashboard', requireAdmin, (req, res) => {
  return res.redirect('/admin/dashboard');
});

export default router;
