import { Router } from '../utils/http.js';
import { requireAdmin } from '../middleware/role.js';
import { dashboard } from '../controllers/adminController.js';
import {
  index as facultyIndex,
  create as facultyCreate,
  store as facultyStore,
  edit as facultyEdit,
  update as facultyUpdate,
  destroy as facultyDestroy
} from '../controllers/facultyController.js';

const router = Router();

router.get('/admin/dashboard', requireAdmin, dashboard);
router.get('/admin/faculties', requireAdmin, facultyIndex);
router.get('/admin/faculties/create', requireAdmin, facultyCreate);
router.post('/admin/faculties', requireAdmin, facultyStore);
router.get('/admin/faculties/:id/edit', requireAdmin, facultyEdit);
router.put('/admin/faculties/:id', requireAdmin, facultyUpdate);
router.delete('/admin/faculties/:id', requireAdmin, facultyDestroy);

export default router;
