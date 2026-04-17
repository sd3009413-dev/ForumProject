const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');
const User = require('./User');

const UserFollow = sequelize.define(
  'UserFollow',
  {
    followerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: User, key: 'id' },
    },
    followingId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: User, key: 'id' },
    },
  },
  { tableName: 'user_follows', timestamps: true }
);

module.exports = UserFollow;

