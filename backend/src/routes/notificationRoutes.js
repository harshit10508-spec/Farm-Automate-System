import { Router } from 'express';
import {
  getNotifications,
  markNotificationRead,
  acknowledgeNotification,
  markAllNotificationsRead,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', getNotifications);
router.put('/read-all', markAllNotificationsRead);
router.put('/:id/read', markNotificationRead);
router.put('/:id/acknowledge', acknowledgeNotification);

export default router;

