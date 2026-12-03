import User from './User.js';
import Farm from './Farm.js';
import Field from './Field.js';
import Sensor from './Sensor.js';
import MoistureReading from './MoistureReading.js';
import PumpLog from './PumpLog.js';
import AnimalDetection from './AnimalDetection.js';
import Notification from './Notification.js';
import WeatherRecord from './WeatherRecord.js';
import DeviceCommand from './DeviceCommand.js';

// Associations (farmer-isolated relational hierarchy)
User.hasMany(Farm, { foreignKey: 'userId', as: 'farms', onDelete: 'CASCADE' });
Farm.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Field, { foreignKey: 'userId', as: 'fields', onDelete: 'CASCADE' });
Field.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Farm.hasMany(Field, { foreignKey: 'farmId', as: 'fields', onDelete: 'CASCADE' });
Field.belongsTo(Farm, { foreignKey: 'farmId', as: 'farm' });

User.hasMany(Sensor, { foreignKey: 'userId', as: 'sensors', onDelete: 'CASCADE' });
Sensor.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Farm.hasMany(Sensor, { foreignKey: 'farmId', as: 'sensors', onDelete: 'CASCADE' });
Sensor.belongsTo(Farm, { foreignKey: 'farmId', as: 'farm' });
Field.hasMany(Sensor, { foreignKey: 'fieldId', as: 'sensors', onDelete: 'CASCADE' });
Sensor.belongsTo(Field, { foreignKey: 'fieldId', as: 'field' });

User.hasMany(MoistureReading, {
  foreignKey: 'userId',
  as: 'moistureReadings',
  onDelete: 'CASCADE',
});
MoistureReading.belongsTo(User, { foreignKey: 'userId', as: 'user' });
MoistureReading.belongsTo(Farm, { foreignKey: 'farmId', as: 'farm' });
MoistureReading.belongsTo(Field, { foreignKey: 'fieldId', as: 'field' });
MoistureReading.belongsTo(Sensor, {
  foreignKey: 'sensorRecordId',
  as: 'sensor',
});

User.hasMany(PumpLog, { foreignKey: 'userId', as: 'pumpLogs', onDelete: 'CASCADE' });
PumpLog.belongsTo(User, { foreignKey: 'userId', as: 'user' });
PumpLog.belongsTo(Farm, { foreignKey: 'farmId', as: 'farm' });
PumpLog.belongsTo(Field, { foreignKey: 'fieldId', as: 'field' });

User.hasMany(AnimalDetection, {
  foreignKey: 'userId',
  as: 'animalDetections',
  onDelete: 'CASCADE',
});
AnimalDetection.belongsTo(User, { foreignKey: 'userId', as: 'user' });
AnimalDetection.belongsTo(Farm, { foreignKey: 'farmId', as: 'farm' });
AnimalDetection.belongsTo(Field, { foreignKey: 'fieldId', as: 'field' });

User.hasMany(Notification, {
  foreignKey: 'userId',
  as: 'notifications',
  onDelete: 'CASCADE',
});
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Notification.belongsTo(Farm, { foreignKey: 'farmId', as: 'farm' });
Notification.belongsTo(Field, { foreignKey: 'fieldId', as: 'field' });

User.hasMany(WeatherRecord, {
  foreignKey: 'userId',
  as: 'weatherRecords',
  onDelete: 'CASCADE',
});
WeatherRecord.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(DeviceCommand, {
  foreignKey: 'userId',
  as: 'deviceCommands',
  onDelete: 'CASCADE',
});
DeviceCommand.belongsTo(User, { foreignKey: 'userId', as: 'user' });
DeviceCommand.belongsTo(Field, { foreignKey: 'fieldId', as: 'field' });

export {
  User,
  Farm,
  Field,
  Sensor,
  MoistureReading,
  PumpLog,
  AnimalDetection,
  Notification,
  WeatherRecord,
  DeviceCommand,
};
