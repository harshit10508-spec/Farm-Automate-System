import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class PumpLog extends Model {}

PumpLog.init(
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
    deviceId: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: 'PUMP-01',
    },
    status: {
      type: DataTypes.ENUM('running', 'completed'),
      allowNull: false,
      defaultValue: 'running',
    },
    startTime: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    stopTime: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
    durationSeconds: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    activationReason: {
      type: DataTypes.ENUM('automatic', 'manual', 'hardware_auto', 'safety_cutoff'),
      allowNull: false,
    },
    stopReason: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: '',
    },
    triggerMoisture: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: null,
    },
    endMoisture: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: null,
    },
    estimatedWaterLiters: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0,
    },
    dataSource: {
      type: DataTypes.ENUM('demo', 'hardware'),
      allowNull: false,
      defaultValue: 'demo',
    },
    events: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => [],
    },
  },
  {
    sequelize,
    modelName: 'PumpLog',
    tableName: 'pump_logs',
    indexes: [
      { fields: ['user_id', 'start_time'] },
      { fields: ['user_id', 'field_id', 'status'] },
      { fields: ['user_id', 'data_source', 'start_time'] },
    ],
  }
);

export default PumpLog;
