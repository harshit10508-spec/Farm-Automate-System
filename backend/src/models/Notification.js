import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class Notification extends Model {}

Notification.init(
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
      allowNull: true,
      defaultValue: null,
    },
    fieldId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      defaultValue: null,
    },
    type: {
      type: DataTypes.ENUM(
        'low_moisture',
        'pump_started',
        'pump_stopped',
        'animal_intrusion',
        'alarm_activated',
        'sensor_disconnected',
        'weather_warning'
      ),
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    severity: {
      type: DataTypes.ENUM('info', 'warning', 'critical'),
      allowNull: false,
      defaultValue: 'info',
    },
    read: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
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
    dataSource: {
      type: DataTypes.ENUM('demo', 'hardware', 'system'),
      allowNull: false,
      defaultValue: 'system',
    },
    channels: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => ({
        inApp: 'delivered',
        push: 'disabled',
        telegram: 'disabled',
        sms: 'disabled',
      }),
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => ({}),
    },
  },
  {
    sequelize,
    modelName: 'Notification',
    tableName: 'notifications',
    indexes: [
      { fields: ['user_id', 'created_at'] },
      { fields: ['user_id', 'read', 'created_at'] },
      { fields: ['user_id', 'type'] },
    ],
  }
);

export default Notification;
