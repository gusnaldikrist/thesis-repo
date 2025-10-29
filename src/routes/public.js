import { Router } from '../utils/http.js';
import publicController from '../controllers/publicController.js';
import publicThesisController from '../controllers/publicThesisController.js';

const router = Router();

router.get('/', publicController.index);
router.get('/theses/:id', publicThesisController.show);

export default router;
