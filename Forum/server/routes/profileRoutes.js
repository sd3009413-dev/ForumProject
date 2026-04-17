const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const auth = require('../middlewares/auth');
const upload = require('../middlewares/upload');
const User = require('../models/User');

router.get('/profile/me', auth, async (req, res) => {
  res.json({ success: true, user: req.user });
});

router.post('/profile/avatar', auth, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'avatar file is required' });
    }

    const mime = String(req.file.mimetype || '').toLowerCase();
    if (!mime.startsWith('image/')) {
      return res.status(400).json({ success: false, error: 'avatar must be an image file' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const previousAvatar = String(user.avatar || '').trim();
    user.avatar = req.file.filename;
    await user.save();

    // Удаляем старый файл только если это локальный загруженный аватар (не дефолт и не внешний URL).
    if (previousAvatar) {
      const isExternal =
        previousAvatar.startsWith('http://') ||
        previousAvatar.startsWith('https://') ||
        previousAvatar.startsWith('data:');
      const isDefault =
        previousAvatar === 'default-avatar.svg' || previousAvatar === 'default-avatar.png';

      if (!isExternal && !isDefault) {
        const avatarName = path.basename(previousAvatar.replace(/^\/?uploads\//, ''));
        if (avatarName && avatarName !== req.file.filename) {
          const uploadsDir = path.join(__dirname, '..', 'uploads');
          const oldAvatarPath = path.join(uploadsDir, avatarName);
          if (fs.existsSync(oldAvatarPath)) {
            try {
              fs.unlinkSync(oldAvatarPath);
            } catch {
              // Не прерываем запрос, если старый файл удалить не удалось.
            }
          }
        }
      }
    }

    const updated = await User.findByPk(user.id, { attributes: { exclude: ['password'] } });
    res.json({ success: true, user: updated });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
});

async function updateUsername(req, res) {
  try {
    const username = String(req.body?.username || '').trim();
    if (!username) {
      return res.status(400).json({ success: false, error: 'username is required' });
    }
    if (username.length < 3 || username.length > 32) {
      return res
        .status(400)
        .json({ success: false, error: 'username must be between 3 and 32 chars' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const exists = await User.findOne({
      where: {
        username,
        id: { [Op.ne]: user.id },
      },
    });
    if (exists) {
      return res.status(409).json({ success: false, error: 'username already taken' });
    }

    user.username = username;
    await user.save();

    const updated = await User.findByPk(user.id, { attributes: { exclude: ['password'] } });
    res.json({ success: true, user: updated });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message || 'Server error' });
  }
}

router.put('/profile/username', auth, updateUsername);
router.post('/profile/username', auth, updateUsername);

module.exports = router;

