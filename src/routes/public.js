import { Router } from '../utils/http.js';
import publicController from '../controllers/publicController.js';
import publicThesisController from '../controllers/publicThesisController.js';
import searchController from '../controllers/searchController.js';

const router = Router();

router.get('/', publicController.index);
router.get('/search', searchController.search);
router.get('/theses/:id', publicThesisController.show);

export default router;
