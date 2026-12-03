import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db.js';

class Farm extends Model {}

Farm.init(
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
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Farm name is required' },
      },
    },
    location: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Farm location is required' },
      },
    },
    landArea: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      validate: {
        min: { args: [0.1], msg: 'Land area must be positive' },
      },
    },
    areaUnit: {
      type: DataTypes.ENUM('acres', 'hectares'),
      allowNull: false,
      defaultValue: 'acres',
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '',
    },
  },
  {
    sequelize,
    modelName: 'Farm',
    tableName: 'farms',
    indexes: [{ fields: ['user_id', 'name'] }],
  }
);

export default Farm;
