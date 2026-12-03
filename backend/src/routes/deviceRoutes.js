import { Router } from 'express';
import {
  ingestHardwareMoisture,
  ingestHardwareIntrusion,
  reportHardwarePumpStatus,
  hardwareHeartbeat,
  getDevicePendingCommands,
  acknowledgeDeviceCommand,
} from '../controllers/deviceController.js';
import { authenticateDevice } from '../middleware/deviceAuthMiddleware.js';

const router = Router();

// Dedicated hardware integration endpoints for ESP8266 / Arduino microcontrollers
router.use(authenticateDevice);

router.post('/moisture', ingestHardwareMoisture);
router.post('/intrusion', ingestHardwareIntrusion);
router.post('/pump-status', reportHardwarePumpStatus);
router.post('/heartbeat', hardwareHeartbeat);
router.get('/commands', getDevicePendingCommands);
router.post('/commands/:commandId/ack', acknowledgeDeviceCommand);

export default router;

