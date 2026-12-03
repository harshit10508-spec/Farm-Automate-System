import { Router } from 'express';
import {
  getWeather,
  updateWeatherLocation,
} from '../controllers/weatherController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', getWeather);
router.put('/location', updateWeatherLocation);

export default router;

