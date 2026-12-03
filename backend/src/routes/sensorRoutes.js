import { Router } from 'express';
import { body } from 'express-validator';
import {
  getSensors,
  registerSensor,
  toggleSensorStatus,
  rotateSensorKey,
  deleteSensor,
} from '../controllers/sensorController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../utils/helpers.js';

const router = Router();

router.use(protect);
router.get('/', getSensors);
router.post(
  '/',
  [
    body('farmId').notEmpty().withMessage('farmId is required'),
    body('fieldId').notEmpty().withMessage('fieldId is required'),
    body('deviceId').trim().notEmpty().withMessage('deviceId is required'),
    body('name').trim().notEmpty().withMessage('Device name is required'),
    body('deviceType')
      .isIn([
        'soil_moisture',
        'pir',
        'ir_laser',
        'arduino_esp8266',
        'pump_controller',
      ])
      .withMessage('Invalid deviceType'),
    validateRequest,
  ],
  registerSensor
);
router.put('/:id/status', toggleSensorStatus);
router.post('/:id/rotate-key', rotateSensorKey);
router.delete('/:id', deleteSensor);

export default router;

