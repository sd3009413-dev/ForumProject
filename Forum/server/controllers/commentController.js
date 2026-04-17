const Comment = require('../models/Comment');
const User = require('../models/User');


// СОЗДАНИЕ КОММЕНТА
exports.createComment = async (req, res) => {
  try {
    const { content } = req.body;
    const postId = req.params.id;

    // временно без auth
    const userId = 1;

    if (!content) {
      return res.json({ success: false, error: 'Пустой комментарий' });
    }

    const comment = await Comment.create({
  content,
  PostId: postId,
  userId
});

    res.json({ success: true, comment });

  } catch (err) {
    console.error(err);
    res.json({ success: false, error: 'Ошибка сервера' });
  }
};

// ПОЛУЧЕНИЕ КОММЕНТОВ
exports.getComments = async (req, res) => {
  try {
    const postId = req.params.id;

    const comments = await Comment.findAll({
      where: { PostId: postId },
      include: [
        {
          model: User,
          attributes: ['username']
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.json({ success: true, comments });

  } catch (err) {
    console.error(err);
    res.json({ success: false });
  }
};