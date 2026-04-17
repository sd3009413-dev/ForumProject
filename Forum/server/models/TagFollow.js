const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');
const User = require('./User');
const Tag = require('./Tag');

const TagFollow = sequelize.define(
  'TagFollow',
  {
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: User, key: 'id' },
    },
    tagId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: Tag, key: 'id' },
    },
  },
  { tableName: 'tag_follows', timestamps: true }
);

module.exports = TagFollow;

