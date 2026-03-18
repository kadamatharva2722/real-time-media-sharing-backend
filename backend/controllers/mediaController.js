const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');
require('dotenv').config();

// Check for missing env variables
if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
  console.error("CRITICAL: Cloudinary environment variables are missing!");
}

// Cloudinary config
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Storage config
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    return {
      folder: 'realtime_imgvdo',
      resource_type: 'auto',
      public_id: `media-${Date.now()}`,
    };
  },
});

// Multer config
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Controller
// Controller
const uploadMedia = async (req, res) => {
  try {
    // Handle Multiple Files
    if (req.files && req.files.length > 0) {
      const urls = req.files.map(file => file.path);
      return res.status(200).json({
        urls: urls,
        type: 'multiple_images'
      });
    }

    // Handle Single File
    if (req.file) {
      return res.status(200).json({
        url: req.file.path,
        type: req.file.mimetype?.startsWith('video') ? 'video' : 'image'
      });
    }

    return res.status(400).json({ message: 'No media file provided' });

  } catch (error) {
    console.error("UPLOAD ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  upload,
  uploadMedia
};