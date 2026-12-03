import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class DeviceCommand extends Model {}

DeviceCommand.init(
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
    fieldId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    deviceId: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    commandType: {
      type: DataTypes.ENUM(
        'PUMP_ON',
        'PUMP_OFF',
        'ALARM_ON',
        'ALARM_OFF',
        'SYNC_THRESHOLDS'
      ),
      allowNull: false,
    },
    payload: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => ({}),
    },
    status: {
      type: DataTypes.ENUM('pending', 'acknowledged', 'executed', 'expired'),
      allowNull: false,
      defaultValue: 'pending',
    },
    issuedBy: {
      type: DataTypes.ENUM('farmer', 'system', 'demo'),
      allowNull: false,
      defaultValue: 'farmer',
    },
    acknowledgedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
  },
  {
    sequelize,
    modelName: 'DeviceCommand',
    tableName: 'device_commands',
    indexes: [
      { fields: ['device_id', 'status', 'created_at'] },
      { fields: ['field_id', 'status'] },
    ],
    hooks: {
      beforeValidate(cmd) {
        if (typeof cmd.deviceId === 'string') {
          cmd.deviceId = cmd.deviceId.trim().toUpperCase();
        }
      },
    },
  }
);

export default DeviceCommand;
