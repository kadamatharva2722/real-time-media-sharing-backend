const cloudinary = require('cloudinary').v2;
const Group = require('../models/Group');
const { detectAndMatch } = require('../services/FaceService');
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
    // Handle Files (supports both multiple and single via upload.array)
    if (req.files && req.files.length > 0) {
      const urls = req.files.map(file => file.path);
      const type = req.files[0].mimetype?.startsWith('video') ? 'video' : 'image';
      
      let matchedUsers = [];
      let allNoFaces = true; // default: no faces detected
      const groupId = req.body.groupId;

      const group = groupId ? await Group.findById(groupId).populate('members', 'name faceEmbeddings') : null;

      if (groupId && type === 'image' && group && group.smartFaceSharing) {
        const memberEmbeddingsMap = {};
        
        // Analyze up to 3 images if multiple uploaded
        const photosToAnalyze = urls.slice(0, 3);
        const allMatchedIds = new Set();

        for (const url of photosToAnalyze) {
          const matchedIds = await detectAndMatch(url, group.members);
          if (matchedIds === null) {
            // No faces in this image
            continue;
          }
          allNoFaces = false;
          matchedIds.forEach(id => allMatchedIds.add(id));
        }

        if (!allNoFaces) {
          matchedUsers = group.members
            .filter(m => allMatchedIds.has(m._id.toString()))
            .map(m => ({ id: m._id, name: m.name }));
        } else {
          // If no faces were detected in ANY of the analyzed images, 
          // we treat it as a broadcast (matchedUsers stays empty, frontend handles as "All")
          matchedUsers = [];
        }
      }

        return res.status(200).json({
          urls: urls,
          url: urls[0],
          type: urls.length > 1 ? 'multiple_images' : type,
          matchedUsers,
          noFacesDetected: allNoFaces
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