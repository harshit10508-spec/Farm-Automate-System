import { Router } from 'express';
import {
  getDemoStatus,
  resetDemoData,
  generateSampleData,
} from '../controllers/demoController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/status', getDemoStatus);
router.post('/reset', resetDemoData);
router.post('/generate', generateSampleData);

export default router;
