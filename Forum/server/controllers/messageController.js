const { Op } = require('sequelize');

const Message = require('../models/Message');
const User = require('../models/User');

function errorResponse(res, status, message) {
  return res.status(status).json({ success: false, error: message });
}

function fileToAttachment(file) {
  const mime = (file.mimetype || '').toLowerCase();
  let type = 'file';
  if (mime.startsWith('image/')) type = 'photo';
  else if (mime.startsWith('video/')) type = 'video';
  else if (mime.startsWith('audio/')) type = 'audio';

  return {
    type,
    url: `/uploads/${file.filename}`,
  };
}

async function sendMessage(req, res) {
  try {
    const senderId = req.user?.id;
    if (!senderId) return errorResponse(res, 401, 'Not authorized');

    const { receiverId, content } = req.body || {};
    if (!receiverId) return errorResponse(res, 400, 'receiverId is required');

    const files = []
      .concat(req.files || [])
      .concat(req.file ? [req.file] : []);

    const attachments = files.map(fileToAttachment);

    const message = await Message.create({
      senderId,
      receiverId: Number(receiverId),
      content: (content ?? '').toString(),
      attachments: JSON.stringify(attachments),
      read: false,
    });

    const created = await Message.findByPk(message.id, {
      include: [
        { model: User, as: 'sender', attributes: { exclude: ['password'] } },
        { model: User, as: 'receiver', attributes: { exclude: ['password'] } },
      ],
    });

    return res.status(201).json({ success: true, message: created });
  } catch (err) {
    return errorResponse(res, 500, err.message || 'Server error');
  }
}

async function getConversation(req, res) {
  try {
    const me = req.user?.id;
    if (!me) return errorResponse(res, 401, 'Not authorized');

    const otherId = Number(req.params?.userId);
    if (!otherId) return errorResponse(res, 400, 'userId is required');

    const messages = await Message.findAll({
      where: {
        [Op.or]: [
          { senderId: me, receiverId: otherId },
          { senderId: otherId, receiverId: me },
        ],
      },
      include: [
        { model: User, as: 'sender', attributes: { exclude: ['password'] } },
        { model: User, as: 'receiver', attributes: { exclude: ['password'] } },
      ],
      order: [['createdAt', 'ASC']],
    });

    await Message.update(
      { read: true },
      {
        where: {
          senderId: otherId,
          receiverId: me,
          read: false,
        },
      }
    );

    return res.json({ success: true, messages });
  } catch (err) {
    return errorResponse(res, 500, err.message || 'Server error');
  }
}

async function getConversationsList(req, res) {
  try {
    const me = req.user?.id;
    if (!me) return errorResponse(res, 401, 'Not authorized');

    const all = await Message.findAll({
      where: {
        [Op.or]: [{ senderId: me }, { receiverId: me }],
      },
      attributes: ['id', 'senderId', 'receiverId', 'content', 'attachments', 'read', 'createdAt'],
      order: [['createdAt', 'DESC']],
    });

    const otherIds = [];
    const seen = new Set();
    for (const m of all) {
      const otherId = m.senderId === me ? m.receiverId : m.senderId;
      if (!seen.has(otherId)) {
        seen.add(otherId);
        otherIds.push(otherId);
      }
    }

    const users = await User.findAll({
      where: { id: otherIds },
      attributes: ['id', 'username', 'avatar'],
    });
    const userById = new Map(users.map((u) => [u.id, u]));

    const result = [];
    for (const otherId of otherIds) {
      const lastMessage = await Message.findOne({
        where: {
          [Op.or]: [
            { senderId: me, receiverId: otherId },
            { senderId: otherId, receiverId: me },
          ],
        },
        order: [['createdAt', 'DESC']],
      });

      const unreadCount = await Message.count({
        where: {
          senderId: otherId,
          receiverId: me,
          read: false,
        },
      });

      const u = userById.get(otherId);
      if (!u) continue;

      result.push({
        user: { id: u.id, username: u.username, avatar: u.avatar },
        lastMessage,
        unreadCount,
      });
    }

    return res.json({ success: true, conversations: result });
  } catch (err) {
    return errorResponse(res, 500, err.message || 'Server error');
  }
}

module.exports = {
  sendMessage,
  getConversation,
  getConversationsList,
};
