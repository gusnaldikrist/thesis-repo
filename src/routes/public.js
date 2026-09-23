import { Router } from 'express';
import publicController from '../controllers/publicController.js';
import publicThesisController from '../controllers/publicThesisController.js';
import publicServiceController from '../controllers/publicServiceController.js';
import publicFaqController from '../controllers/publicFaqController.js';
import publicStatisticsController from '../controllers/publicStatisticsController.js';
import searchController from '../controllers/searchController.js';
import { downloadRateLimiter } from '../middleware/rateLimit.js';
import oaiController from '../controllers/oaiController.js';

const router = Router();

router.get('/', publicController.index);
router.get('/robots.txt', publicController.robotsTxt);
router.get('/sitemap.xml', publicController.sitemap);
router.get('/oai', oaiController.handle);
router.get('/contact', publicController.contactPage);
router.get('/about', publicController.aboutPage);
router.get('/faq', publicFaqController.index);
router.get('/browse', publicController.browseIndex);
router.get('/browse/recent', publicController.browseRecent);
router.get('/browse/popular', publicController.browsePopular);
router.get('/browse/faculties', publicController.browseFaculties);
router.get('/browse/faculties/:id', publicController.facultyDetail);
router.get('/browse/departments/:id', publicController.departmentDetail);
router.get('/browse/years', publicController.browseYears);
router.get('/browse/years/:year', publicController.yearDetail);
router.get('/browse/methods', publicController.browseMethods);
router.get('/browse/methods/:method', publicController.methodDetail);
router.get('/search', searchController.search);
router.get('/statistics', publicStatisticsController.index);
router.get('/services', publicServiceController.index);
router.get('/services/:slug', publicServiceController.show);
router.get(
  '/thesis/:id/files/:fileId/download',
  downloadRateLimiter,
  publicThesisController.download
);
router.get('/thesis/:id/files/:fileId/preview', publicThesisController.preview);
router.get('/thesis/:id/export/bibtex', publicThesisController.exportBibtex);
router.get('/thesis/:id/:slug?', publicThesisController.show);
router.get('/theses/:id/:slug?', publicThesisController.show);

export default router;
