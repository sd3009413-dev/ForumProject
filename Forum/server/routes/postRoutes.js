const express = require('express');
const router = express.Router();

const postController = require('../controllers/postController');
const protect = require('../middlewares/auth');
const upload = require('../middlewares/upload');

// =======================
// ПОСТЫ
// =======================

router.post('/', protect, upload.array('images', 5), postController.createPost);
router.put('/:id', protect, upload.array('images', 5), postController.updatePost);
router.get('/', postController.getAllPosts);
router.get('/:id', postController.getPostById);
router.delete('/:id', protect, postController.deletePost);

// =======================
// ЛАЙКИ
// =======================

router.post('/:id/like', protect, postController.likePost);

// =======================
// КОММЕНТЫ
// =======================

router.post('/:id/comments', protect, postController.addComment);
router.get('/:id/comments', postController.getComments);

// лайк/анлайк комментария (toggle)
router.post('/comments/:commentId/like', protect, postController.likeComment);

module.exports = router;