const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const User = require('./User');
const Tag = require('./Tag');
const Comment = require('./Comment');
const Category = require('./Category');

// безопасный парсер JSON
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

const Post = sequelize.define(
  'Post',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    title: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: true }
    },

    content: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: { notEmpty: true }
    },

    authorId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: User,
        key: 'id'
      }
    },

    categoryId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: Category,
        key: 'id',
      },
    },

    // 📸 картинки
    images: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]'
    },

    // ❤️ лайки (массив userId)
    likes: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]'
    },

    // 🔥 количество лайков
    likesCount: {
      type: DataTypes.VIRTUAL,
      get() {
        const likes = parseJsonArray(this.getDataValue('likes'));
        return likes.length;
      }
    }
  },
  {
    tableName: 'posts',
    timestamps: true
  }
);

//
// 🔗 СВЯЗИ (ВАЖНО ПОРЯДОК)
//

// автор
Post.belongsTo(User, { as: 'author', foreignKey: 'authorId' });

// категория
Post.belongsTo(Category, { as: 'category', foreignKey: 'categoryId' });
Category.hasMany(Post, { foreignKey: 'categoryId' });

// теги
Post.belongsToMany(Tag, { through: 'PostTags' });
Tag.belongsToMany(Post, { through: 'PostTags' });

// комментарии
Post.hasMany(Comment, { foreignKey: 'postId', onDelete: 'CASCADE' });
Comment.belongsTo(Post, { foreignKey: 'postId' });

module.exports = Post;