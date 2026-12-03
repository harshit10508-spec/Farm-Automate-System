import { Router } from 'express';
import { body } from 'express-validator';
import {
  getIrrigationOverview,
  controlPump,
  updateFieldIrrigationConfig,
} from '../controllers/irrigationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../utils/helpers.js';

const router = Router();

router.use(protect);
router.get('/', getIrrigationOverview);
router.post(
  '/pump',
  [
    body('fieldId').notEmpty().withMessage('fieldId is required'),
    body('action').isIn(['ON', 'OFF']).withMessage('action must be ON or OFF'),
    validateRequest,
  ],
  controlPump
);
router.put('/fields/:fieldId', updateFieldIrrigationConfig);

export default router;

