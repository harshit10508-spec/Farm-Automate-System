import { Router } from 'express';
import { body } from 'express-validator';
import {
  getMoistureReadings,
  getMoistureChartData,
  createSampleMoistureReading,
  exportMoistureCsv,
} from '../controllers/moistureController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../utils/helpers.js';

const router = Router();

router.use(protect);
router.get('/', getMoistureReadings);
router.get('/charts', getMoistureChartData);
router.get('/export/csv', exportMoistureCsv);
router.post(
  '/sample',
  [
    body('moisturePercentage')
      .optional()
      .isFloat({ min: 0, max: 100 })
      .withMessage('Moisture percentage must be between 0 and 100'),
    validateRequest,
  ],
  createSampleMoistureReading
);

export default router;

