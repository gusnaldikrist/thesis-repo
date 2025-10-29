import { Router } from '../utils/http.js';
import { requireStudent } from '../middleware/role.js';
import studentController from '../controllers/studentController.js';
import submissionController from '../controllers/submissionController.js';

const router = Router();

router.get('/student/dashboard', requireStudent, studentController.dashboard);
router.get('/student/submit', requireStudent, submissionController.create);
router.get('/student/submit/draft', requireStudent, submissionController.getDraft);
router.post('/student/submit/draft', requireStudent, submissionController.storeDraft);
router.post('/student/submit', requireStudent, submissionController.submit);
export default router;
