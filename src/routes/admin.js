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
import {
  index as departmentIndex,
  create as departmentCreate,
  store as departmentStore,
  edit as departmentEdit,
  update as departmentUpdate,
  destroy as departmentDestroy
} from '../controllers/departmentController.js';
import {
  index as lecturerIndex,
  create as lecturerCreate,
  store as lecturerStore,
  edit as lecturerEdit,
  update as lecturerUpdate,
  destroy as lecturerDestroy
} from '../controllers/lecturerController.js';
import {
  index as userIndex,
  create as userCreate,
  store as userStore,
  resetPassword as userResetPassword,
  toggleStatus as userToggleStatus
} from '../controllers/userController.js';

const router = Router();

router.get('/admin/dashboard', requireAdmin, dashboard);
router.get('/admin/faculties', requireAdmin, facultyIndex);
router.get('/admin/faculties/create', requireAdmin, facultyCreate);
router.post('/admin/faculties', requireAdmin, facultyStore);
router.get('/admin/faculties/:id/edit', requireAdmin, facultyEdit);
router.put('/admin/faculties/:id', requireAdmin, facultyUpdate);
router.delete('/admin/faculties/:id', requireAdmin, facultyDestroy);
router.get('/admin/departments', requireAdmin, departmentIndex);
router.get('/admin/departments/create', requireAdmin, departmentCreate);
router.post('/admin/departments', requireAdmin, departmentStore);
router.get('/admin/departments/:id/edit', requireAdmin, departmentEdit);
router.put('/admin/departments/:id', requireAdmin, departmentUpdate);
router.delete('/admin/departments/:id', requireAdmin, departmentDestroy);
router.get('/admin/lecturers', requireAdmin, lecturerIndex);
router.get('/admin/lecturers/create', requireAdmin, lecturerCreate);
router.post('/admin/lecturers', requireAdmin, lecturerStore);
router.get('/admin/lecturers/:id/edit', requireAdmin, lecturerEdit);
router.put('/admin/lecturers/:id', requireAdmin, lecturerUpdate);
router.delete('/admin/lecturers/:id', requireAdmin, lecturerDestroy);
router.get('/admin/users', requireAdmin, userIndex);
router.get('/admin/users/create', requireAdmin, userCreate);
router.post('/admin/users', requireAdmin, userStore);
router.post('/admin/users/:id/reset-password', requireAdmin, userResetPassword);
router.post('/admin/users/:id/toggle-status', requireAdmin, userToggleStatus);

export default router;
