import { Router } from 'express';
import { body } from 'express-validator';
import {
  getFarmsAndFields,
  createFarm,
  updateFarm,
  deleteFarm,
  createField,
  updateField,
  deleteField,
  loadSampleFarmSetup,
} from '../controllers/farmController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../utils/helpers.js';

const router = Router();

router.use(protect);
router.get('/', getFarmsAndFields);
router.post('/sample-setup', loadSampleFarmSetup);

router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Farm name is required'),
    body('location').trim().notEmpty().withMessage('Farm location is required'),
    body('landArea').isFloat({ min: 0.1 }).withMessage('Valid land area is required'),
    validateRequest,
  ],
  createFarm
);
router.put('/:id', updateFarm);
router.delete('/:id', deleteFarm);

router.post(
  '/fields',
  [
    body('farmId').notEmpty().withMessage('farmId is required'),
    body('name').trim().notEmpty().withMessage('Field name is required'),
    body('cropName').trim().notEmpty().withMessage('Crop name is required'),
    validateRequest,
  ],
  createField
);
router.put('/fields/:id', updateField);
router.delete('/fields/:id', deleteField);

export default router;
