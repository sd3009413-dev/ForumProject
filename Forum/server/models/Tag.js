const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Tag = sequelize.define('Tag', {
  name: {
    type: DataTypes.STRING,
    unique: true
  }
});

module.exports = Tag;