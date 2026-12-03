import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class MoistureReading extends Model {}

MoistureReading.init(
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
    sensorRecordId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      defaultValue: null,
    },
    sensorId: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    moisturePercentage: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      validate: { min: 0, max: 100 },
    },
    status: {
      type: DataTypes.ENUM('Dry', 'Normal', 'Wet'),
      allowNull: false,
    },
    dataSource: {
      type: DataTypes.ENUM('demo', 'hardware'),
      allowNull: false,
      defaultValue: 'demo',
    },
    timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'MoistureReading',
    tableName: 'moisture_readings',
    indexes: [
      { fields: ['user_id', 'timestamp'] },
      { fields: ['user_id', 'field_id', 'timestamp'] },
      { fields: ['user_id', 'data_source', 'timestamp'] },
      { fields: ['sensor_id'] },
    ],
  }
);

export default MoistureReading;
