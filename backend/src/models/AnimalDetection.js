import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class AnimalDetection extends Model {}

AnimalDetection.init(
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
    fieldId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    eventId: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
    },
    sensorId: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    sensorType: {
      type: DataTypes.ENUM('PIR', 'IR', 'Laser'),
      allowNull: false,
    },
    farmZone: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    detectionStatus: {
      type: DataTypes.ENUM('Detected', 'Cleared', 'Acknowledged'),
      allowNull: false,
      defaultValue: 'Detected',
    },
    alarmStatus: {
      type: DataTypes.ENUM('ON', 'OFF'),
      allowNull: false,
      defaultValue: 'ON',
    },
    notificationDeliveryStatus: {
      type: DataTypes.ENUM('Delivered', 'Pending', 'Failed'),
      allowNull: false,
      defaultValue: 'Delivered',
    },
    acknowledged: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    acknowledgedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue:
        'Motion/beam interruption detected by perimeter sensor (species cannot be determined by PIR/IR hardware).',
    },
    dataSource: {
      type: DataTypes.ENUM('demo', 'hardware'),
      allowNull: false,
      defaultValue: 'demo',
    },
    detectedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'AnimalDetection',
    tableName: 'animal_detections',
    indexes: [
      { fields: ['user_id', 'detected_at'] },
      { fields: ['user_id', 'farm_zone', 'detected_at'] },
      { fields: ['user_id', 'acknowledged'] },
      { fields: ['user_id', 'data_source'] },
    ],
  }
);

export default AnimalDetection;
