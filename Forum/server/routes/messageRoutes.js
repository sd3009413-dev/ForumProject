const express = require('express');
const router = express.Router();

const messageController = require('../controllers/messageController');
const auth = require('../middlewares/auth');
const upload = require('../middlewares/upload');

// отправить сообщение
router.post('/', auth, upload.array('attachments', 5), messageController.sendMessage);

// получить диалог
router.get('/:userId', auth, messageController.getConversation);

module.exports = router;