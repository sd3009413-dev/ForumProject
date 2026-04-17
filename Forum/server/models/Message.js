const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const User = require('./User');

function parseJsonArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const Message = sequelize.define(
  'Message',
  {
    content: {
      type: DataTypes.TEXT,
      allowNull: true,
      defaultValue: '',
    },
    senderId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    receiverId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    attachments: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    },
    read: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    attachmentsParsed: {
      type: DataTypes.VIRTUAL,
      get() {
        return parseJsonArray(this.getDataValue('attachments'));
      },
    },
  },
  {
    tableName: 'messages',
    timestamps: true,
  }
);

module.exports = Message;

Message.belongsTo(User, { as: 'sender', foreignKey: 'senderId' });
Message.belongsTo(User, { as: 'receiver', foreignKey: 'receiverId' });