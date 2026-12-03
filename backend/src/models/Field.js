import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class Field extends Model {}

Field.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    farmId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Field name is required' },
      },
    },
    zoneName: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: 'Zone A',
    },
    cropName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Crop name is required' },
      },
    },
    soilType: {
      type: DataTypes.ENUM(
        'Loamy',
        'Clay',
        'Sandy',
        'Silty',
        'Black Cotton',
        'Red Laterite',
        'Other'
      ),
      allowNull: false,
      defaultValue: 'Loamy',
    },
    plantingDate: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    area: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 1,
      validate: { min: 0.05 },
    },
    minMoistureThreshold: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 30,
      validate: { min: 5, max: 80 },
    },
    maxMoistureThreshold: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 70,
      validate: { min: 15, max: 95 },
    },
    irrigationMode: {
      type: DataTypes.ENUM('automatic', 'manual'),
      allowNull: false,
      defaultValue: 'automatic',
    },
    pumpStatus: {
      type: DataTypes.ENUM('ON', 'OFF'),
      allowNull: false,
      defaultValue: 'OFF',
    },
    alarmStatus: {
      type: DataTypes.ENUM('ON', 'OFF'),
      allowNull: false,
      defaultValue: 'OFF',
    },
    lastIrrigationAt: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
    currentMoisture: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 48,
      validate: { min: 0, max: 100 },
    },
    pumpFlowRateLpm: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 45,
      validate: { min: 1 },
    },
  },
  {
    sequelize,
    modelName: 'Field',
    tableName: 'fields',
    indexes: [{ fields: ['user_id', 'farm_id'] }],
    hooks: {
      beforeValidate(field) {
        if (!field.zoneName && field.name) {
          field.zoneName = field.name;
        }
      },
    },
  }
);

export default Field;
