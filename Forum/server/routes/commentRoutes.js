const router = require('express').Router();
const commentController = require('../controllers/commentController');
const auth = require('../middlewares/auth');


router.get('/posts/:id/comments', commentController.getComments);
router.post('/posts/:id/comments', auth, commentController.createComment);

module.exports = router;