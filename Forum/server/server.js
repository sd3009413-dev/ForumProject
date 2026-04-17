require('dotenv').config();

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

const sequelize = require('./config/sequelize');
const Category = require('./models/Category');

const authRoutes = require('./routes/authRoutes');
const postRoutes = require('./routes/postRoutes');
const messageRoutes = require('./routes/messageRoutes');
const conversationRoutes = require('./routes/conversationRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const tagRoutes = require('./routes/tagRoutes');
const profileRoutes = require('./routes/profileRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');

async function ensureMessageSchema() {
  const qi = sequelize.getQueryInterface();
  // Если таблицы ещё нет — обычный sync её создаст
  const tables = await qi.showAllTables();
  const hasMessages = tables.map(String).some((t) => t.toLowerCase() === 'messages');
  if (!hasMessages) return;

  const columns = await qi.describeTable('messages');

  if (!columns.attachments) {
    await qi.addColumn('messages', 'attachments', {
      type: require('sequelize').DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    });
  }

  if (!columns.read) {
    await qi.addColumn('messages', 'read', {
      type: require('sequelize').DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
  }
}

async function ensurePostSchema() {
  const qi = sequelize.getQueryInterface();
  const tables = await qi.showAllTables();
  const hasPosts = tables.map(String).some((t) => t.toLowerCase() === 'posts');
  if (!hasPosts) return;

  const columns = await qi.describeTable('posts');
  if (!columns.categoryId) {
    await qi.addColumn('posts', 'categoryId', {
      type: require('sequelize').DataTypes.INTEGER,
      allowNull: true,
    });
  }
}

async function ensureCommentSchema() {
  const qi = sequelize.getQueryInterface();
  const tables = await qi.showAllTables();
  const hasComments = tables.map(String).some((t) => t.toLowerCase() === 'comments');
  if (!hasComments) return;

  const columns = await qi.describeTable('comments');
  if (!columns.parentId) {
    await qi.addColumn('comments', 'parentId', {
      type: require('sequelize').DataTypes.INTEGER,
      allowNull: true,
    });
  }
  if (!columns.likes) {
    await qi.addColumn('comments', 'likes', {
      type: require('sequelize').DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    });
  }
}

async function ensureSubscriptionSchema() {
  // Просто гарантируем создание таблиц (без alter/drop).
  require('./models/UserFollow');
  require('./models/CategoryFollow');
  require('./models/TagFollow');
  await sequelize.sync();
}

async function ensureDefaultCategories() {
  // Набор “из коробки” для UI.
  const defaults = [
    { name: 'Обновления', slug: 'updates' },
    { name: 'Новости', slug: 'news' },
    { name: 'Обсуждения', slug: 'discussions' },
    { name: 'Вопросы', slug: 'questions' },
  ];

  for (const c of defaults) {
    // findOrCreate по slug, чтобы не плодить дубликаты
    await Category.findOrCreate({ where: { slug: c.slug }, defaults: c });
  }
}

async function ensureAvatarDefaults() {
  // Миграция старых/битых значений аватаров.
  await sequelize.query(
    "UPDATE users SET avatar = 'default-avatar.svg' WHERE avatar IS NULL OR avatar = '' OR avatar = 'default-avatar.png'"
  );
}


const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, '..', 'client')));
app.use('/client', express.static(path.join(__dirname, '..', 'client')));

app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api', categoryRoutes);
app.use('/api', tagRoutes);
app.use('/api', profileRoutes);
app.use('/api', subscriptionRoutes);

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

const PORT = Number(process.env.PORT) || 5000;

(async () => {
  await sequelize.authenticate();
  // Базовое создание таблиц.
  await sequelize.sync();
  // Точечные апдейты схемы без drop/alter всей БД (SQLite + FK).
  await ensureMessageSchema();
  await ensurePostSchema();
  await ensureCommentSchema();
  await ensureDefaultCategories();
  await ensureSubscriptionSchema();
  await ensureAvatarDefaults();

  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
})();

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});
