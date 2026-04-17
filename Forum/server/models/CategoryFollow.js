const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');
const User = require('./User');
const Category = require('./Category');

const CategoryFollow = sequelize.define(
  'CategoryFollow',
  {
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: User, key: 'id' },
    },
    categoryId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: Category, key: 'id' },
    },
  },
  { tableName: 'category_follows', timestamps: true }
);

module.exports = CategoryFollow;

