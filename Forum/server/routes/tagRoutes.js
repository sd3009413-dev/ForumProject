const router = require('express').Router();
const sequelize = require('../config/sequelize');
const Tag = require('../models/Tag');

// популярные теги + поиск по тегам
router.get('/tags', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    // SQLite: через сырый запрос считаем привязки в PostTags
    const [rows] = await sequelize.query(
      `
      SELECT t.id, t.name, COUNT(pt.TagId) AS postsCount
      FROM tags t
      LEFT JOIN PostTags pt ON pt.TagId = t.id
      ${q ? 'WHERE lower(t.name) LIKE :q' : ''}
      GROUP BY t.id
      ORDER BY postsCount DESC, t.name ASC
      LIMIT :limit
      `,
      {
        replacements: { q: `%${q}%`, limit },
      }
    );

    // Normalize to objects; sqlite returns strings for COUNT
    const tags = (rows || []).map((r) => ({
      id: r.id,
      name: r.name,
      postsCount: Number(r.postsCount || 0),
    }));

    res.json({ success: true, tags });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

// создать тег вручную (не обязательно, но удобно)
router.post('/tags', async (req, res) => {
  try {
    const { name } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, error: 'name is required' });
    }
    const tagName = String(name).trim().toLowerCase();
    const [tag] = await Tag.findOrCreate({ where: { name: tagName }, defaults: { name: tagName } });
    res.status(201).json({ success: true, tag });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

module.exports = router;

