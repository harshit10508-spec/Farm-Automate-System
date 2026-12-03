import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class WeatherRecord extends Model {}

WeatherRecord.init(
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
    locationName: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    lat: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    lon: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    current: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => ({}),
    },
    forecast: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => [],
    },
    irrigationSuggestion: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '',
    },
    source: {
      type: DataTypes.ENUM('openweather', 'fallback_estimate'),
      allowNull: false,
      defaultValue: 'fallback_estimate',
    },
    apiNotice: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '',
    },
    fetchedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'WeatherRecord',
    tableName: 'weather_records',
    indexes: [{ fields: ['user_id', 'fetched_at'] }],
  }
);

export default WeatherRecord;
