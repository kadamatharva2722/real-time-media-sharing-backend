const express = require('express');
const router = express.Router();
const { upload, uploadMedia } = require('../controllers/mediaController');
const { protect } = require('../middleware/authMiddleware');

router.post('/upload', upload.array('media', 10), uploadMedia);

module.exports = router;
