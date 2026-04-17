const router = require('express').Router();
const { Op } = require('sequelize');

const auth = require('../middlewares/auth');
const sequelize = require('../config/sequelize');

const User = require('../models/User');
const Post = require('../models/Post');
const Category = require('../models/Category');
const Tag = require('../models/Tag');

const UserFollow = require('../models/UserFollow');
const CategoryFollow = require('../models/CategoryFollow');
const TagFollow = require('../models/TagFollow');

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

// списки подписок текущего пользователя
router.get('/subscriptions', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const [userFollows, categoryFollows, tagFollows] = await Promise.all([
      UserFollow.findAll({ where: { followerId: userId } }),
      CategoryFollow.findAll({ where: { userId } }),
      TagFollow.findAll({ where: { userId } }),
    ]);

    const followingIds = userFollows.map((f) => f.followingId);
    const categoryIds = categoryFollows.map((f) => f.categoryId);
    const tagIds = tagFollows.map((f) => f.tagId);

    const [users, categories, tags] = await Promise.all([
      User.findAll({ where: { id: followingIds }, attributes: ['id', 'username', 'avatar'] }),
      Category.findAll({ where: { id: categoryIds }, attributes: ['id', 'name', 'slug'] }),
      Tag.findAll({ where: { id: tagIds }, attributes: ['id', 'name'] }),
    ]);

    res.json({ success: true, users, categories, tags });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

// toggle follow user
router.post('/subscriptions/users/:userId', auth, async (req, res) => {
  try {
    const followerId = req.user.id;
    const followingId = Number(req.params.userId);
    if (!followingId || followingId === followerId) {
      return res.status(400).json({ success: false, error: 'Invalid userId' });
    }

    const existing = await UserFollow.findOne({ where: { followerId, followingId } });
    if (existing) {
      await existing.destroy();
      return res.json({ success: true, following: false });
    }
    await UserFollow.create({ followerId, followingId });
    res.json({ success: true, following: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

// toggle follow category
router.post('/subscriptions/categories/:categoryId', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const categoryId = Number(req.params.categoryId);
    if (!categoryId) return res.status(400).json({ success: false, error: 'Invalid categoryId' });

    const existing = await CategoryFollow.findOne({ where: { userId, categoryId } });
    if (existing) {
      await existing.destroy();
      return res.json({ success: true, following: false });
    }
    await CategoryFollow.create({ userId, categoryId });
    res.json({ success: true, following: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

// toggle follow tag
router.post('/subscriptions/tags/:tagId', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const tagId = Number(req.params.tagId);
    if (!tagId) return res.status(400).json({ success: false, error: 'Invalid tagId' });

    const existing = await TagFollow.findOne({ where: { userId, tagId } });
    if (existing) {
      await existing.destroy();
      return res.json({ success: true, following: false });
    }
    await TagFollow.create({ userId, tagId });
    res.json({ success: true, following: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

// лента по подпискам
router.get('/subscriptions/feed', auth, async (req, res) => {
  try {
    const me = req.user.id;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    const [userFollows, categoryFollows, tagFollows] = await Promise.all([
      UserFollow.findAll({ where: { followerId: me } }),
      CategoryFollow.findAll({ where: { userId: me } }),
      TagFollow.findAll({ where: { userId: me } }),
    ]);

    const followingIds = userFollows.map((f) => f.followingId);
    const categoryIds = categoryFollows.map((f) => f.categoryId);
    const tagIds = tagFollows.map((f) => f.tagId);

    // посты по авторам/категория
    const whereBase = {};
    const ors = [];
    if (followingIds.length) ors.push({ authorId: { [Op.in]: followingIds } });
    if (categoryIds.length) ors.push({ categoryId: { [Op.in]: categoryIds } });
    if (ors.length) whereBase[Op.or] = ors;

    // посты по тегам: получаем id постов через PostTags
    let postIdsByTags = [];
    if (tagIds.length) {
      const [rows] = await sequelize.query(
        `SELECT DISTINCT PostId as postId FROM PostTags WHERE TagId IN (${tagIds.map(() => '?').join(',')})`,
        { replacements: tagIds }
      );
      postIdsByTags = (rows || []).map((r) => Number(r.postId)).filter(Boolean);
    }

    const finalWhere =
      postIdsByTags.length && ors.length
        ? { [Op.or]: [whereBase, { id: { [Op.in]: postIdsByTags } }] }
        : postIdsByTags.length
          ? { id: { [Op.in]: postIdsByTags } }
          : whereBase;

    const { count, rows } = await Post.findAndCountAll({
      where: finalWhere,
      include: [
        { model: User, as: 'author', attributes: ['id', 'username', 'avatar'] },
        { model: Category, as: 'category', attributes: ['id', 'name', 'slug'], required: false },
        { model: Tag, as: 'Tags', attributes: ['id', 'name'], through: { attributes: [] } },
      ],
      distinct: true,
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    const posts = rows.map((p) => {
      const likes = parseJsonArray(p.likes);
      return { ...p.toJSON(), likesCount: likes.length, userLiked: likes.includes(me) };
    });

    res.json({ success: true, posts, page, totalPages: Math.max(1, Math.ceil(count / limit)), total: count });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

module.exports = router;

