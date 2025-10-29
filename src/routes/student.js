import { Router } from '../utils/http.js';
import { requireStudent } from '../middleware/role.js';
import studentController from '../controllers/studentController.js';

const router = Router();

router.get('/student/dashboard', requireStudent, studentController.dashboard);

export default router;
