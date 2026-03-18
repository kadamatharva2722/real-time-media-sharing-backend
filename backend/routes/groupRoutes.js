const express = require('express');
const router = express.Router();
const { createGroup, joinGroup, getUserGroups, getGroupById, updateGroup } = require('../controllers/groupController');
const { protect } = require('../middleware/authMiddleware');

router.post('/create', protect, createGroup);
router.post('/join', protect, joinGroup);
router.get('/', protect, getUserGroups);
router.get('/:id', protect, getGroupById);
router.put('/:id', protect, updateGroup);

module.exports = router;
