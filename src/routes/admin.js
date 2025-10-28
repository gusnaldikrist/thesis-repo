import { Router } from '../utils/http.js';
import { requireAdmin } from '../middleware/role.js';
import { dashboard } from '../controllers/adminController.js';

const router = Router();

router.get('/admin/dashboard', requireAdmin, dashboard);

export default router;
