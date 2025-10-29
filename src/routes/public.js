import { Router } from '../utils/http.js';
import publicThesisController from '../controllers/publicThesisController.js';

const router = Router();

router.get('/theses/:id', publicThesisController.show);

export default router;
