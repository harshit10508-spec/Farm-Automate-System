import { DataTypes, Model } from 'sequelize';
import bcrypt from 'bcryptjs';
import { sequelize } from '../config/db.js';

export const DEFAULT_USER_LOCATION = {
  city: 'Pune',
  state: 'Maharashtra',
  country: 'IN',
  lat: 18.5204,
  lon: 73.8567,
};

export const DEFAULT_IRRIGATION_SETTINGS = {
  defaultMinMoisture: 30,
  defaultMaxMoisture: 70,
  autoIrrigationEnabled: true,
  pumpFlowRateLpm: 45,
  maxContinuousRunMinutes: 60,
};

export const DEFAULT_NOTIFICATION_PREFS = {
  lowMoisture: true,
  pumpEvents: true,
  animalIntrusion: true,
  weatherWarnings: true,
  sensorDisconnected: true,
  pushEnabled: false,
  smsEnabled: false,
  telegramEnabled: false,
  telegramChatId: '',
};

class User extends Model {
  async comparePassword(candidate) {
    if (!this.password) return false;
    return bcrypt.compare(candidate, this.password);
  }

  toSafeObject() {
    const obj = this.get({ plain: true });
    delete obj.password;
    return {
      ...obj,
      location: { ...DEFAULT_USER_LOCATION, ...(obj.location || {}) },
      irrigationSettings: {
        ...DEFAULT_IRRIGATION_SETTINGS,
        ...(obj.irrigationSettings || {}),
      },
      notificationPreferences: {
        ...DEFAULT_NOTIFICATION_PREFS,
        ...(obj.notificationPreferences || {}),
      },
    };
  }
}

User.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Farmer name is required' },
        len: { args: [1, 100], msg: 'Name must be under 100 characters' },
      },
    },
    email: {
      type: DataTypes.STRING(191),
      allowNull: false,
      unique: true,
      validate: {
        isEmail: { msg: 'Please provide a valid email address' },
      },
    },
    password: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        len: { args: [6, 255], msg: 'Password must be at least 6 characters' },
      },
    },
    phone: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: '',
    },
    role: {
      type: DataTypes.ENUM('farmer', 'admin'),
      allowNull: false,
      defaultValue: 'farmer',
    },
    location: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => ({ ...DEFAULT_USER_LOCATION }),
    },
    irrigationSettings: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => ({ ...DEFAULT_IRRIGATION_SETTINGS }),
    },
    notificationPreferences: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: () => ({ ...DEFAULT_NOTIFICATION_PREFS }),
    },
    demoModeEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    defaultScope: {
      attributes: { exclude: ['password'] },
    },
    scopes: {
      withPassword: {
        attributes: { include: ['password'] },
      },
    },
    hooks: {
      beforeValidate(user) {
        if (typeof user.email === 'string') {
          user.email = user.email.trim().toLowerCase();
        }
        if (typeof user.name === 'string') {
          user.name = user.name.trim();
        }
        if (typeof user.phone === 'string') {
          user.phone = user.phone.trim();
        }
      },
      async beforeCreate(user) {
        if (user.password) {
          const salt = await bcrypt.genSalt(10);
          user.password = await bcrypt.hash(user.password, salt);
        }
      },
      async beforeUpdate(user) {
        if (user.changed('password') && user.password) {
          const salt = await bcrypt.genSalt(10);
          user.password = await bcrypt.hash(user.password, salt);
        }
      },
    },
  }
);

export default User;
