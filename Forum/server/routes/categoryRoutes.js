const router = require('express').Router();
const Category = require('../models/Category');

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9а-яё-]/gi, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

// список категорий
router.get('/categories', async (_req, res) => {
  try {
    const categories = await Category.findAll({ order: [['name', 'ASC']] });
    res.json({ success: true, categories });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

// создать категорию (просто, без админки)
router.post('/categories', async (req, res) => {
  try {
    const { name } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, error: 'name is required' });
    }
    const slug = slugify(name);
    const [cat] = await Category.findOrCreate({
      where: { slug },
      defaults: { name: String(name).trim(), slug },
    });
    res.status(201).json({ success: true, category: cat });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

module.exports = router;

