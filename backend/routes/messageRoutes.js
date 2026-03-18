const express = require('express');
const router = express.Router();
const { sendMessage, getGroupMessages } = require('../controllers/messageController');
const { protect } = require('../middleware/authMiddleware');

router.post('/send', protect, sendMessage);
router.get('/group/:groupId', protect, getGroupMessages);

module.exports = router;
