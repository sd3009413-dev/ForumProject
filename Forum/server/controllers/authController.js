const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

// 📌 Регистрация
const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    const exists = await User.findOne({ where: { email } });
    if (exists) {
      return res.status(400).json({
        success: false,
        error: 'Пользователь уже существует'
      });
    }

    const user = await User.create({
      username,
      email,
      // ВАЖНО: хеширование делает hook модели User (beforeCreate/beforeUpdate)
      password
    });

    const safeUser = await User.findByPk(user.id, {
      attributes: { exclude: ['password'] }
    });

    res.json({
      success: true,
      user: safeUser
    });

  } catch (e) {
    console.error(e);
    res.status(500).json({
      success: false,
      error: 'Ошибка регистрации'
    });
  }
};

// 📌 Логин (🔥 С COOKIE)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(400).json({
        success: false,
        error: 'Пользователь не найден'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        error: 'Неверный пароль'
      });
    }

    const token = jwt.sign(
      { id: user.id },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '7d' }
    );

    // 🔥 ВАЖНО — COOKIE
    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'lax',
    });

    res.json({
      success: true
    });

  } catch (e) {
    console.error(e);
    res.status(500).json({
      success: false,
      error: 'Ошибка входа'
    });
  }
};

// 📌 Получить текущего пользователя
const getMe = async (req, res) => {
  try {
    const token = req.cookies?.token;

    if (!token) {
      return res.json({
        success: false
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');

    const user = await User.findByPk(decoded.id, {
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.json({
        success: false
      });
    }

    res.json({
      success: true,
      user
    });

  } catch (e) {
    return res.json({
      success: false
    });
  }
};

// 📌 Logout
const logout = (req, res) => {
  res.clearCookie('token');

  res.json({
    success: true
  });
};

module.exports = {
  register,
  login,
  getMe,
  logout
};