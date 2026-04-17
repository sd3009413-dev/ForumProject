const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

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

const Comment = sequelize.define(
  'Comment',
  {
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    postId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    parentId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    likes: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    },
    likesCount: {
      type: DataTypes.VIRTUAL,
      get() {
        return parseJsonArray(this.getDataValue('likes')).length;
      },
    },
  },
  {
    tableName: 'comments',
    timestamps: true,
  }
);

module.exports = Comment;

// Self-relation for threads
Comment.belongsTo(Comment, { as: 'parent', foreignKey: 'parentId' });
Comment.hasMany(Comment, { as: 'replies', foreignKey: 'parentId' });