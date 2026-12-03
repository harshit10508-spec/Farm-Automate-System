import { DataTypes } from 'sequelize';

export async function up(queryInterface) {
  const existingTables = (await queryInterface.showAllTables()).map((t) =>
    (typeof t === 'string' ? t : t.tableName || Object.values(t)[0]).toLowerCase()
  );

  const hasTable = (name) => existingTables.includes(name.toLowerCase());

  if (!hasTable('users')) {
    await queryInterface.createTable('users', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      name: { type: DataTypes.STRING(100), allowNull: false },
      email: { type: DataTypes.STRING(191), allowNull: false, unique: true },
      password: { type: DataTypes.STRING(255), allowNull: false },
      phone: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
      role: {
        type: DataTypes.ENUM('farmer', 'admin'),
        allowNull: false,
        defaultValue: 'farmer',
      },
      location: { type: DataTypes.JSON, allowNull: false },
      irrigation_settings: { type: DataTypes.JSON, allowNull: false },
      notification_preferences: { type: DataTypes.JSON, allowNull: false },
      demo_mode_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
  }

  if (!hasTable('farms')) {
    await queryInterface.createTable('farms', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      name: { type: DataTypes.STRING(120), allowNull: false },
      location: { type: DataTypes.STRING(200), allowNull: false },
      land_area: { type: DataTypes.DOUBLE, allowNull: false },
      area_unit: {
        type: DataTypes.ENUM('acres', 'hectares'),
        allowNull: false,
        defaultValue: 'acres',
      },
      description: { type: DataTypes.TEXT, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('farms', ['user_id', 'name'], {
      name: 'idx_farms_user_name',
    });
  }

  if (!hasTable('fields')) {
    await queryInterface.createTable('fields', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      farm_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'farms', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      name: { type: DataTypes.STRING(120), allowNull: false },
      zone_name: { type: DataTypes.STRING(120), allowNull: false },
      crop_name: { type: DataTypes.STRING(100), allowNull: false },
      soil_type: {
        type: DataTypes.ENUM(
          'Loamy',
          'Clay',
          'Sandy',
          'Silty',
          'Black Cotton',
          'Red Laterite',
          'Other'
        ),
        allowNull: false,
        defaultValue: 'Loamy',
      },
      planting_date: { type: DataTypes.DATE, allowNull: false },
      area: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 1 },
      min_moisture_threshold: {
        type: DataTypes.DOUBLE,
        allowNull: false,
        defaultValue: 30,
      },
      max_moisture_threshold: {
        type: DataTypes.DOUBLE,
        allowNull: false,
        defaultValue: 70,
      },
      irrigation_mode: {
        type: DataTypes.ENUM('automatic', 'manual'),
        allowNull: false,
        defaultValue: 'automatic',
      },
      pump_status: {
        type: DataTypes.ENUM('ON', 'OFF'),
        allowNull: false,
        defaultValue: 'OFF',
      },
      alarm_status: {
        type: DataTypes.ENUM('ON', 'OFF'),
        allowNull: false,
        defaultValue: 'OFF',
      },
      last_irrigation_at: { type: DataTypes.DATE, allowNull: true },
      current_moisture: {
        type: DataTypes.DOUBLE,
        allowNull: false,
        defaultValue: 48,
      },
      pump_flow_rate_lpm: {
        type: DataTypes.DOUBLE,
        allowNull: false,
        defaultValue: 45,
      },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('fields', ['user_id', 'farm_id'], {
      name: 'idx_fields_user_farm',
    });
  }

  if (!hasTable('sensors')) {
    await queryInterface.createTable('sensors', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      farm_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'farms', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      field_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'fields', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      device_id: { type: DataTypes.STRING(80), allowNull: false, unique: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      device_type: {
        type: DataTypes.ENUM(
          'soil_moisture',
          'pir',
          'ir_laser',
          'arduino_esp8266',
          'pump_controller'
        ),
        allowNull: false,
      },
      zone: { type: DataTypes.STRING(120), allowNull: false, defaultValue: 'Zone A' },
      status: {
        type: DataTypes.ENUM('online', 'offline'),
        allowNull: false,
        defaultValue: 'online',
      },
      data_source: {
        type: DataTypes.ENUM('demo', 'hardware'),
        allowNull: false,
        defaultValue: 'demo',
      },
      firmware_version: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: '1.0.0-sim',
      },
      api_key_hash: { type: DataTypes.STRING(128), allowNull: true },
      api_key_prefix: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: '',
      },
      last_communication_at: { type: DataTypes.DATE, allowNull: false },
      metadata: { type: DataTypes.JSON, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('sensors', ['user_id', 'device_type', 'status'], {
      name: 'idx_sensors_user_type_status',
    });
    await queryInterface.addIndex('sensors', ['field_id'], {
      name: 'idx_sensors_field',
    });
    await queryInterface.addIndex('sensors', ['last_communication_at'], {
      name: 'idx_sensors_last_comm',
    });
  }

  if (!hasTable('moisture_readings')) {
    await queryInterface.createTable('moisture_readings', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      farm_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'farms', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      field_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'fields', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      sensor_record_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        references: { model: 'sensors', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      sensor_id: { type: DataTypes.STRING(80), allowNull: false },
      moisture_percentage: { type: DataTypes.DOUBLE, allowNull: false },
      status: {
        type: DataTypes.ENUM('Dry', 'Normal', 'Wet'),
        allowNull: false,
      },
      data_source: {
        type: DataTypes.ENUM('demo', 'hardware'),
        allowNull: false,
        defaultValue: 'demo',
      },
      timestamp: { type: DataTypes.DATE, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('moisture_readings', ['user_id', 'timestamp'], {
      name: 'idx_moisture_user_ts',
    });
    await queryInterface.addIndex(
      'moisture_readings',
      ['user_id', 'field_id', 'timestamp'],
      { name: 'idx_moisture_user_field_ts' }
    );
    await queryInterface.addIndex(
      'moisture_readings',
      ['user_id', 'data_source', 'timestamp'],
      { name: 'idx_moisture_user_source_ts' }
    );
    await queryInterface.addIndex('moisture_readings', ['sensor_id'], {
      name: 'idx_moisture_sensor_id',
    });
  }

  if (!hasTable('pump_logs')) {
    await queryInterface.createTable('pump_logs', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      farm_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'farms', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      field_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'fields', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      device_id: {
        type: DataTypes.STRING(80),
        allowNull: false,
        defaultValue: 'PUMP-01',
      },
      status: {
        type: DataTypes.ENUM('running', 'completed'),
        allowNull: false,
        defaultValue: 'running',
      },
      start_time: { type: DataTypes.DATE, allowNull: false },
      stop_time: { type: DataTypes.DATE, allowNull: true },
      duration_seconds: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      activation_reason: {
        type: DataTypes.ENUM('automatic', 'manual', 'hardware_auto', 'safety_cutoff'),
        allowNull: false,
      },
      stop_reason: { type: DataTypes.STRING(120), allowNull: false, defaultValue: '' },
      trigger_moisture: { type: DataTypes.DOUBLE, allowNull: true },
      end_moisture: { type: DataTypes.DOUBLE, allowNull: true },
      estimated_water_liters: {
        type: DataTypes.DOUBLE,
        allowNull: false,
        defaultValue: 0,
      },
      data_source: {
        type: DataTypes.ENUM('demo', 'hardware'),
        allowNull: false,
        defaultValue: 'demo',
      },
      events: { type: DataTypes.JSON, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('pump_logs', ['user_id', 'start_time'], {
      name: 'idx_pumps_user_start',
    });
    await queryInterface.addIndex('pump_logs', ['user_id', 'field_id', 'status'], {
      name: 'idx_pumps_user_field_status',
    });
    await queryInterface.addIndex('pump_logs', ['user_id', 'data_source', 'start_time'], {
      name: 'idx_pumps_user_source_start',
    });
  }

  if (!hasTable('animal_detections')) {
    await queryInterface.createTable('animal_detections', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      farm_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'farms', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      field_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'fields', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      event_id: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      sensor_id: { type: DataTypes.STRING(80), allowNull: false },
      sensor_type: {
        type: DataTypes.ENUM('PIR', 'IR', 'Laser'),
        allowNull: false,
      },
      farm_zone: { type: DataTypes.STRING(120), allowNull: false },
      detection_status: {
        type: DataTypes.ENUM('Detected', 'Cleared', 'Acknowledged'),
        allowNull: false,
        defaultValue: 'Detected',
      },
      alarm_status: {
        type: DataTypes.ENUM('ON', 'OFF'),
        allowNull: false,
        defaultValue: 'ON',
      },
      notification_delivery_status: {
        type: DataTypes.ENUM('Delivered', 'Pending', 'Failed'),
        allowNull: false,
        defaultValue: 'Delivered',
      },
      acknowledged: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      acknowledged_at: { type: DataTypes.DATE, allowNull: true },
      notes: { type: DataTypes.TEXT, allowNull: false },
      data_source: {
        type: DataTypes.ENUM('demo', 'hardware'),
        allowNull: false,
        defaultValue: 'demo',
      },
      detected_at: { type: DataTypes.DATE, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('animal_detections', ['user_id', 'detected_at'], {
      name: 'idx_detections_user_time',
    });
    await queryInterface.addIndex(
      'animal_detections',
      ['user_id', 'farm_zone', 'detected_at'],
      { name: 'idx_detections_user_zone_time' }
    );
    await queryInterface.addIndex('animal_detections', ['user_id', 'acknowledged'], {
      name: 'idx_detections_user_ack',
    });
  }

  if (!hasTable('notifications')) {
    await queryInterface.createTable('notifications', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      farm_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        references: { model: 'farms', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      field_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        references: { model: 'fields', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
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
      title: { type: DataTypes.STRING(200), allowNull: false },
      message: { type: DataTypes.TEXT, allowNull: false },
      severity: {
        type: DataTypes.ENUM('info', 'warning', 'critical'),
        allowNull: false,
        defaultValue: 'info',
      },
      read: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      acknowledged: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      acknowledged_at: { type: DataTypes.DATE, allowNull: true },
      data_source: {
        type: DataTypes.ENUM('demo', 'hardware', 'system'),
        allowNull: false,
        defaultValue: 'system',
      },
      channels: { type: DataTypes.JSON, allowNull: false },
      metadata: { type: DataTypes.JSON, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('notifications', ['user_id', 'created_at'], {
      name: 'idx_notifications_user_created',
    });
    await queryInterface.addIndex(
      'notifications',
      ['user_id', 'read', 'created_at'],
      { name: 'idx_notifications_user_read_created' }
    );
  }

  if (!hasTable('weather_records')) {
    await queryInterface.createTable('weather_records', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      location_name: { type: DataTypes.STRING(150), allowNull: false },
      lat: { type: DataTypes.DOUBLE, allowNull: true },
      lon: { type: DataTypes.DOUBLE, allowNull: true },
      current: { type: DataTypes.JSON, allowNull: false },
      forecast: { type: DataTypes.JSON, allowNull: false },
      irrigation_suggestion: { type: DataTypes.TEXT, allowNull: false },
      source: {
        type: DataTypes.ENUM('openweather', 'fallback_estimate'),
        allowNull: false,
        defaultValue: 'fallback_estimate',
      },
      api_notice: { type: DataTypes.TEXT, allowNull: false },
      fetched_at: { type: DataTypes.DATE, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('weather_records', ['user_id', 'fetched_at'], {
      name: 'idx_weather_user_fetched',
    });
  }

  if (!hasTable('device_commands')) {
    await queryInterface.createTable('device_commands', {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      field_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'fields', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      device_id: { type: DataTypes.STRING(80), allowNull: false },
      command_type: {
        type: DataTypes.ENUM(
          'PUMP_ON',
          'PUMP_OFF',
          'ALARM_ON',
          'ALARM_OFF',
          'SYNC_THRESHOLDS'
        ),
        allowNull: false,
      },
      payload: { type: DataTypes.JSON, allowNull: false },
      status: {
        type: DataTypes.ENUM('pending', 'acknowledged', 'executed', 'expired'),
        allowNull: false,
        defaultValue: 'pending',
      },
      issued_by: {
        type: DataTypes.ENUM('farmer', 'system', 'demo'),
        allowNull: false,
        defaultValue: 'farmer',
      },
      acknowledged_at: { type: DataTypes.DATE, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex(
      'device_commands',
      ['device_id', 'status', 'created_at'],
      { name: 'idx_commands_device_status' }
    );
    await queryInterface.addIndex('device_commands', ['field_id', 'status'], {
      name: 'idx_commands_field_status',
    });
  }
}

export async function down(queryInterface) {
  await queryInterface.dropTable('device_commands');
  await queryInterface.dropTable('weather_records');
  await queryInterface.dropTable('notifications');
  await queryInterface.dropTable('animal_detections');
  await queryInterface.dropTable('pump_logs');
  await queryInterface.dropTable('moisture_readings');
  await queryInterface.dropTable('sensors');
  await queryInterface.dropTable('fields');
  await queryInterface.dropTable('farms');
  await queryInterface.dropTable('users');
}
