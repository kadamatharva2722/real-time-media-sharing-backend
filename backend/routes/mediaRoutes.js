const express = require('express');
const router = express.Router();
const { upload, uploadMedia } = require('../controllers/mediaController');
const { protect } = require('../middleware/authMiddleware');

router.post('/upload', protect, upload.single('media'), uploadMedia);

module.exports = router;
