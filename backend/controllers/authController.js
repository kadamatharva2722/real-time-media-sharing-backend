const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { getFaceDescriptor } = require('../services/FaceService');

// @desc    Register a new user
// @route   POST /auth/signup
// @access  Public
const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const userExists = await User.findOne({ email });

    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const user = await User.create({
      name,
      email,
      password,
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        profilePic: user.profilePic,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Auth user & get token
// @route   POST /auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });


    if (user && (await user.matchPassword(password))) {
      const token = generateToken(user._id);

      console.log("GENERATED TOKEN:", token); // 🔥 IMPORTANT
      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        profilePic: user.profilePic,
        token: token,
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user profile
// @route   GET /auth/profile
// @access  Private
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (user) {
      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        profilePic: user.profilePic,
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user profile
// @route   PUT /auth/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.name = req.body.name || user.name;
      if (req.body.profilePic !== undefined) {
        user.profilePic = req.body.profilePic;
      }

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        profilePic: updatedUser.profilePic,
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Register face embeddings
// @route   POST /auth/register-face
// @access  Private
const registerFace = async (req, res) => {
  try {
    const { images } = req.body; // Array of 3 Cloudinary URLs
    if (!images || images.length < 3) {
      return res.status(400).json({ message: 'Please provide 3 face images' });
    }

    const descriptors = [];
    for (const imageUrl of images) {
      const descriptor = await getFaceDescriptor(imageUrl);
      if (descriptor) {
        descriptors.push(descriptor);
      }
    }

    if (descriptors.length === 0) {
      return res.status(400).json({ message: 'No faces detected in the provided images' });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.faceEmbeddings = descriptors;
    await user.save();

    res.json({ message: 'Face registered successfully', count: descriptors.length });
  } catch (error) {
    console.error('Face registration error:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  signup,
  login,
  getProfile,
  updateProfile,
  registerFace,
};
