import { Farm, Field, Sensor } from '../models/index.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { seedSampleForUser } from '../seed/seedData.js';
import { parsePositiveInt } from '../utils/helpers.js';

export async function loadSampleFarmSetup(req, res, next) {
  try {
    const result = await seedSampleForUser(req.user);
    if (result.skipped) {
      return res.json({
        success: true,
        message:
          'Sample setup skipped because you already have farms configured.',
        data: result,
      });
    }
    res.status(201).json({
      success: true,
      message:
        'Sample farms, 4 fields, sensors, and 14-day demo history created.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getFarmsAndFields(req, res, next) {
  try {
    const userId = req.user.id;
    const [farms, fields] = await Promise.all([
      Farm.findAll({ where: { userId }, order: [['createdAt', 'DESC']] }),
      Field.findAll({
        where: { userId },
        include: [
          { model: Farm, as: 'farm', attributes: ['id', 'name', 'location'] },
        ],
        order: [['createdAt', 'DESC']],
      }),
    ]);

    res.json({
      success: true,
      farms: farms.map((f) => f.get({ plain: true })),
      fields: fields.map((f) => f.get({ plain: true })),
    });
  } catch (err) {
    next(err);
  }
}

export async function createFarm(req, res, next) {
  try {
    const { name, location, landArea, areaUnit, description } = req.body;
    const farm = await Farm.create({
      userId: req.user.id,
      name,
      location,
      landArea: Number(landArea),
      areaUnit: areaUnit || 'acres',
      description: description || '',
    });

    res.status(201).json({
      success: true,
      message: 'Farm created successfully.',
      data: farm,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateFarm(req, res, next) {
  try {
    const farmId = parsePositiveInt(req.params.id);
    if (!farmId) throw new AppError('Invalid farm ID.', 400);

    const farm = await Farm.findOne({
      where: { id: farmId, userId: req.user.id },
    });
    if (!farm) throw new AppError('Farm not found.', 404);

    const { name, location, landArea, areaUnit, description } = req.body;
    if (name !== undefined) farm.name = name;
    if (location !== undefined) farm.location = location;
    if (landArea !== undefined) farm.landArea = Number(landArea);
    if (areaUnit !== undefined) farm.areaUnit = areaUnit;
    if (description !== undefined) farm.description = description;

    await farm.save();
    res.json({ success: true, message: 'Farm updated.', data: farm });
  } catch (err) {
    next(err);
  }
}

export async function deleteFarm(req, res, next) {
  try {
    const farmId = parsePositiveInt(req.params.id);
    if (!farmId) throw new AppError('Invalid farm ID.', 400);

    const farm = await Farm.findOne({
      where: { id: farmId, userId: req.user.id },
    });
    if (!farm) throw new AppError('Farm not found.', 404);

    await Sensor.destroy({ where: { farmId: farm.id, userId: req.user.id } });
    await Field.destroy({ where: { farmId: farm.id, userId: req.user.id } });
    await farm.destroy();

    res.json({
      success: true,
      message: 'Farm and its associated fields removed.',
    });
  } catch (err) {
    next(err);
  }
}

export async function createField(req, res, next) {
  try {
    const {
      farmId,
      name,
      zoneName,
      cropName,
      soilType,
      plantingDate,
      area,
      minMoistureThreshold,
      maxMoistureThreshold,
      irrigationMode,
      pumpFlowRateLpm,
    } = req.body;

    const parsedFarmId = parsePositiveInt(farmId);
    if (!parsedFarmId) throw new AppError('Valid farmId is required.', 400);

    const farm = await Farm.findOne({
      where: { id: parsedFarmId, userId: req.user.id },
    });
    if (!farm) throw new AppError('Parent farm not found.', 404);

    const minT =
      minMoistureThreshold !== undefined ? Number(minMoistureThreshold) : 30;
    const maxT =
      maxMoistureThreshold !== undefined ? Number(maxMoistureThreshold) : 70;
    if (Number.isNaN(minT) || Number.isNaN(maxT) || minT >= maxT) {
      throw new AppError(
        'Minimum moisture threshold must be less than maximum threshold.',
        400
      );
    }

    const field = await Field.create({
      userId: req.user.id,
      farmId: farm.id,
      name,
      zoneName: zoneName || name,
      cropName,
      soilType: soilType || 'Loamy',
      plantingDate: plantingDate ? new Date(plantingDate) : new Date(),
      area: area ? Number(area) : 1,
      minMoistureThreshold: minT,
      maxMoistureThreshold: maxT,
      irrigationMode: irrigationMode || 'automatic',
      pumpFlowRateLpm: pumpFlowRateLpm ? Number(pumpFlowRateLpm) : 45,
    });

    res.status(201).json({
      success: true,
      message: 'Field created successfully.',
      data: field,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateField(req, res, next) {
  try {
    const fieldId = parsePositiveInt(req.params.id);
    if (!fieldId) throw new AppError('Invalid field ID.', 400);

    const field = await Field.findOne({
      where: { id: fieldId, userId: req.user.id },
    });
    if (!field) throw new AppError('Field not found.', 404);

    const updatable = [
      'name',
      'zoneName',
      'cropName',
      'soilType',
      'plantingDate',
      'area',
      'minMoistureThreshold',
      'maxMoistureThreshold',
      'irrigationMode',
      'pumpFlowRateLpm',
    ];

    for (const key of updatable) {
      if (req.body[key] !== undefined) {
        if (
          [
            'area',
            'minMoistureThreshold',
            'maxMoistureThreshold',
            'pumpFlowRateLpm',
          ].includes(key)
        ) {
          field[key] = Number(req.body[key]);
        } else if (key === 'plantingDate') {
          field[key] = new Date(req.body[key]);
        } else {
          field[key] = req.body[key];
        }
      }
    }

    if (field.minMoistureThreshold >= field.maxMoistureThreshold) {
      throw new AppError(
        'Minimum moisture threshold must be less than maximum threshold.',
        400
      );
    }

    await field.save();
    res.json({ success: true, message: 'Field updated.', data: field });
  } catch (err) {
    next(err);
  }
}

export async function deleteField(req, res, next) {
  try {
    const fieldId = parsePositiveInt(req.params.id);
    if (!fieldId) throw new AppError('Invalid field ID.', 400);

    const field = await Field.findOne({
      where: { id: fieldId, userId: req.user.id },
    });
    if (!field) throw new AppError('Field not found.', 404);

    await Sensor.destroy({ where: { fieldId: field.id, userId: req.user.id } });
    await field.destroy();

    res.json({ success: true, message: 'Field deleted.' });
  } catch (err) {
    next(err);
  }
}
