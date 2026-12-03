import crypto from 'crypto';
import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class Sensor extends Model {
  static hashApiKey(rawKey) {
    return crypto.createHash('sha256').update(rawKey).digest('hex');
  }

  static generateApiKey() {
    const raw = `sf_dev_${crypto.randomBytes(20).toString('hex')}`;
    const hash = Sensor.hashApiKey(raw);
    const prefix = raw.slice(0, 14);
    return { raw, hash, prefix };
  }
}

Sensor.init(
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
      unique: true,
      validate: {
        notEmpty: { msg: 'Device ID is required' },
      },
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Device name is required' },
      },
    },
    deviceType: {
      type: DataTypes.ENUM(
        'soil_moisture',
        'pir',
        'ir_laser',
        'arduino_esp8266',
        'pump_controller'
      ),
      allowNull: false,
    },
    zone: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: 'Zone A',
    },
    status: {
      type: DataTypes.ENUM('online', 'offline'),
      allowNull: false,
      defaultValue: 'online',
    },
    dataSource: {
      type: DataTypes.ENUM('demo', 'hardware'),
      allowNull: false,
      defaultValue: 'demo',
    },
    firmwareVersion: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: '1.0.0-sim',
    },
    apiKeyHash: {
      type: DataTypes.STRING(128),
      allowNull: true,
    },
    apiKeyPrefix: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: '',
    },
    lastCommunicationAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => ({}),
    },
  },
  {
    sequelize,
    modelName: 'Sensor',
    tableName: 'sensors',
    defaultScope: {
      attributes: { exclude: ['apiKeyHash'] },
    },
    scopes: {
      withApiKey: {
        attributes: { include: ['apiKeyHash'] },
      },
    },
    indexes: [
      { fields: ['user_id', 'device_type', 'status'] },
      { fields: ['field_id'] },
      { fields: ['last_communication_at'] },
    ],
    hooks: {
      beforeValidate(sensor) {
        if (typeof sensor.deviceId === 'string') {
          sensor.deviceId = sensor.deviceId.trim().toUpperCase();
        }
        if (typeof sensor.name === 'string') {
          sensor.name = sensor.name.trim();
        }
      },
    },
  }
);

export default Sensor;
