const { Op } = require('sequelize');

const sequelize = require('../config/sequelize');
const Post = require('../models/Post');
const User = require('../models/User');
const Tag = require('../models/Tag');
const Comment = require('../models/Comment');
const Category = require('../models/Category');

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

function parseTags(tags) {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  return String(tags)
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}


// =======================
// ➕ СОЗДАНИЕ ПОСТА
// =======================

const createPost = async (req, res) => {
  try {
    const { title, content, tags, categoryId } = req.body;

    const imagePaths = req.files
      ? req.files.map(file => `/uploads/${file.filename}`)
      : [];

    const post = await Post.create({
      title,
      content,
      authorId: req.user.id,
      images: JSON.stringify(imagePaths),
      categoryId: categoryId ? Number(categoryId) : null,
    });

    // 🏷 ТЕГИ
    if (tags) {
      let parsedTags = [];

      try {
        parsedTags = typeof tags === 'string'
          ? tags.split(',').map(t => t.trim())
          : tags;
      } catch (e) {
        parsedTags = [];
      }

      const tagInstances = await Promise.all(
        parsedTags.map(name =>
          Tag.findOrCreate({ where: { name } }).then(t => t[0])
        )
      );

      await post.setTags(tagInstances);
    }

    res.json({ success: true, post });

  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: 'Ошибка создания поста' });
  }
};

// =======================
// ✏️ ОБНОВЛЕНИЕ ПОСТА
// =======================

const updatePost = async (req, res) => {
  try {
    const { title, content, tags, categoryId, existingImages, filesToDelete } = req.body;

    const post = await Post.findByPk(req.params.id, {
      include: [{ model: Tag, as: 'Tags' }],
    });
    if (!post) {
      return res.status(404).json({ error: 'Пост не найден' });
    }

    if (post.authorId !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Недостаточно прав' });
    }

    // existing images (from client) + new uploads - removed
    const keepImages = parseJsonArray(existingImages);
    const toDelete = new Set(parseJsonArray(filesToDelete));
    const uploaded = Array.isArray(req.files) ? req.files.map((f) => `/uploads/${f.filename}`) : [];

    const nextImages = keepImages.filter((img) => !toDelete.has(img)).concat(uploaded);

    await post.update({
      title: String(title || post.title).trim(),
      content: String(content || post.content).trim(),
      categoryId: categoryId ? Number(categoryId) : null,
      images: JSON.stringify(nextImages),
    });

    // update tags relation
    const parsedTags = parseTags(tags);
    const tagInstances = await Promise.all(
      parsedTags.map((name) => Tag.findOrCreate({ where: { name } }).then((t) => t[0]))
    );
    await post.setTags(tagInstances);

    const updated = await Post.findByPk(post.id, {
      include: [
        { model: User, as: 'author', attributes: ['id', 'username', 'avatar'] },
        { model: Category, as: 'category', attributes: ['id', 'name', 'slug'], required: false },
        { model: Tag, as: 'Tags', attributes: ['id', 'name'], through: { attributes: [] } },
      ],
    });

    res.json({ success: true, post: updated });

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
};

// =======================
// 📄 ВСЕ ПОСТЫ (🔥 ВАЖНО)
// =======================

const getAllPosts = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    const q = String(req.query.q || '').trim();
    const tag = String(req.query.tag || '').trim();
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
    const authorId = req.query.authorId ? Number(req.query.authorId) : null;

    const where = {};
    if (q) {
      where[Op.or] = [
        { title: { [Op.like]: `%${q}%` } },
        { content: { [Op.like]: `%${q}%` } },
      ];
    }
    if (categoryId) where.categoryId = categoryId;
    if (authorId) where.authorId = authorId;

    const include = [
      {
        model: User,
        as: 'author',
        attributes: ['id', 'username', 'avatar'],
      },
      {
        model: Category,
        as: 'category',
        attributes: ['id', 'name', 'slug'],
        required: false,
      },
      {
        model: Tag,
        as: 'Tags',
        attributes: ['name'],
        through: { attributes: [] },
        ...(tag ? { where: { name: tag }, required: true } : {}),
      },
    ];

    const { count, rows } = await Post.findAndCountAll({
      where,
      include: [
        ...include,
      ],
      attributes: {
        include: [
          [
            sequelize.literal('(SELECT COUNT(*) FROM comments AS c WHERE c.postId = Post.id)'),
            'commentsCount'
          ]
        ]
      },
      distinct: true,
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    const totalPages = Math.max(1, Math.ceil(count / limit));
    res.json({ success: true, posts: rows, page, totalPages, total: count });

  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false });
  }
};

// =======================
// 📄 ОДИН ПОСТ
// =======================

const getPostById = async (req, res) => {
  try {
    const post = await Post.findByPk(req.params.id, {
      include: [
        { model: User, as: 'author' },
        { model: Category, as: 'category' },
        { model: Tag, as: 'Tags' },
        {
          model: Comment,
          include: {
            model: User,
            attributes: ['username']
          }
        }
      ]
    });

    res.json({ success: true, post });

  } catch (e) {
    res.status(500).json({ success: false });
  }
};

// =======================
// ❌ УДАЛЕНИЕ
// =======================

const deletePost = async (req, res) => {
  try {
    const post = await Post.findByPk(req.params.id);

    if (!post) return res.status(404).json({ success: false });

    if (post.authorId !== req.user.id) {
      return res.status(403).json({ success: false });
    }

    await post.destroy();

    res.json({ success: true });

  } catch (e) {
    res.status(500).json({ success: false });
  }
};

// =======================
// 💬 КОММЕНТЫ
// =======================

const addComment = async (req, res) => {
  try {
    const { content, parentId } = req.body;
    if (!content || !String(content).trim()) {
      return res.status(400).json({ success: false, error: 'Пустой комментарий' });
    }

    const comment = await Comment.create({
      content: String(content).trim(),
      postId: req.params.id,
      userId: req.user.id,
      parentId: parentId ? Number(parentId) : null,
    });

    res.json({ success: true, comment });

  } catch (e) {
    res.status(500).json({ success: false });
  }
};

const getComments = async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const me = req.user?.id ? Number(req.user.id) : null;

    const all = await Comment.findAll({
      where: { postId },
      include: [{ model: User, attributes: ['id', 'username', 'avatar'] }],
      order: [['createdAt', 'ASC']],
    });

    const normalizeLikes = (value) => {
      try {
        return Array.isArray(value) ? value : JSON.parse(value || '[]');
      } catch {
        return [];
      }
    };

    const items = all.map((c) => {
      const likes = normalizeLikes(c.likes);
      return {
        id: c.id,
        content: c.content,
        postId: c.postId,
        userId: c.userId,
        parentId: c.parentId,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        likesCount: likes.length,
        userLiked: me ? likes.includes(me) : false,
        User: c.User,
      };
    });

    const byId = new Map(items.map((i) => [i.id, { ...i, replies: [] }]));
    const roots = [];
    for (const i of items) {
      const node = byId.get(i.id);
      if (i.parentId && byId.has(i.parentId)) {
        byId.get(i.parentId).replies.push(node);
      } else {
        roots.push(node);
      }
    }

    // Sort replies by time (asc)
    const sortTree = (nodes) => {
      nodes.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      for (const n of nodes) sortTree(n.replies);
    };
    sortTree(roots);

    res.json({ success: true, comments: roots });

  } catch (e) {
    res.status(500).json({ success: false });
  }
};

const likeComment = async (req, res) => {
  try {
    const commentId = Number(req.params.commentId);
    const comment = await Comment.findByPk(commentId);
    if (!comment) return res.status(404).json({ success: false, error: 'Комментарий не найден' });

    let likes = [];
    try {
      likes = JSON.parse(comment.likes || '[]');
      if (!Array.isArray(likes)) likes = [];
    } catch {
      likes = [];
    }

    const me = Number(req.user.id);
    const has = likes.includes(me);
    const next = has ? likes.filter((id) => id !== me) : likes.concat(me);
    comment.likes = JSON.stringify(next);
    await comment.save();

    res.json({ success: true, likesCount: next.length, userLiked: !has });
  } catch (e) {
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
};

// =======================
// ❤️ ЛАЙКИ
// =======================

const likePost = async (req, res) => {
  try {
    const post = await Post.findByPk(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false });
    }

    let likes = JSON.parse(post.likes || '[]');

    if (likes.includes(req.user.id)) {
      likes = likes.filter(id => id !== req.user.id);
    } else {
      likes.push(req.user.id);
    }

    post.likes = JSON.stringify(likes);
    await post.save();

    res.json({ success: true, likes: likes.length, likesCount: likes.length });

  } catch (e) {
    res.status(500).json({ success: false });
  }
};

// =======================
// EXPORT
// =======================

module.exports = {
  createPost,
  updatePost,
  getAllPosts,
  getPostById,
  deletePost,
  addComment,
  getComments,
  likePost,
  likeComment,
};