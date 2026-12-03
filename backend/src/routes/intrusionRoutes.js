import { Router } from 'express';
import {
  getDetections,
  acknowledgeDetection,
  toggleZoneAlarm,
  triggerSampleIntrusion,
} from '../controllers/intrusionController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', getDetections);
router.post('/sample', triggerSampleIntrusion);
router.put('/:id/acknowledge', acknowledgeDetection);
router.put('/zones/:fieldId/alarm', toggleZoneAlarm);

export default router;

