import { Router } from 'express';
import {
  getAnalytics,
  exportAnalyticsCsv,
} from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', getAnalytics);
router.get('/export/csv', exportAnalyticsCsv);

export default router;

