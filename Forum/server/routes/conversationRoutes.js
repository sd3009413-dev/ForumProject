const express = require('express');
const router = express.Router();

const messageController = require('../controllers/messageController');
const auth = require('../middlewares/auth');

// получить список диалогов
router.get('/', auth, messageController.getConversationsList);

module.exports = router;