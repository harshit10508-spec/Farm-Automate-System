import {
  resetDemoDataForUser,
  generateAdditionalSampleDataForUser,
} from '../seed/seedData.js';
import simulatorManager from '../services/simulatorService.js';

export async function getDemoStatus(req, res) {
  res.json({
    success: true,
    data: {
      userDemoModeEnabled: Boolean(req.user.demoModeEnabled),
      simulator: simulatorManager.status(),
    },
  });
}

export async function resetDemoData(req, res, next) {
  try {
    const result = await resetDemoDataForUser(req.user);
    res.json({
      success: true,
      message:
        'Demo data reset cleanly. Fresh 14-day sample farms, fields, sensors, readings, pump logs, intrusions, weather, and notifications generated for your account.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function generateSampleData(req, res, next) {
  try {
    const result = await generateAdditionalSampleDataForUser(req.user);
    res.status(201).json({
      success: true,
      message: result.fullSeed
        ? 'Created sample farms, 4 fields, sensors, and 14-day historical telemetry.'
        : `Generated ${result.readingsAdded} new moisture reading(s) and ${result.detectionsAdded} perimeter event(s) for existing demo sensors.`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
