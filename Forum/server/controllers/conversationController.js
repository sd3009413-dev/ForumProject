const Message = require('../models/Message');
const User = require('../models/User');
const { Op } = require('sequelize');

// получить список диалогов
const getConversations = async (req, res) => {
  try {
    const userId = req.user.id;

    // находим все сообщения пользователя
    const messages = await Message.findAll({
      where: {
        [Op.or]: [
          { senderId: userId },
          { receiverId: userId }
        ]
      }
    });

    // собираем уникальных пользователей
    const userIds = new Set();

    messages.forEach(m => {
      if (m.senderId !== userId) userIds.add(m.senderId);
      if (m.receiverId !== userId) userIds.add(m.receiverId);
    });

    // получаем пользователей
    const users = await User.findAll({
      where: {
        id: [...userIds]
      },
      attributes: ['id', 'username']
    });

    res.json(users);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

module.exports = {
  getConversations
};