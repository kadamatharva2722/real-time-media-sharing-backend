const Group = require('../models/Group');

// Helper to generate invite code
const generateInviteCode = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

// @desc    Create a new group
// @route   POST /groups/create
// @access  Private
const createGroup = async (req, res) => {
  try {
    const { name } = req.body;
    let invite_code = generateInviteCode();
    
    // Ensure unique invite code
    let exists = await Group.findOne({ invite_code });
    while (exists) {
      invite_code = generateInviteCode();
      exists = await Group.findOne({ invite_code });
    }

    const group = await Group.create({
      name,
      invite_code,
      admin: req.user._id,
      members: [req.user._id],
    });

    res.status(201).json(group);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Join a group
// @route   POST /groups/join
// @access  Private
const joinGroup = async (req, res) => {
  try {
    const { invite_code } = req.body;
    
    const group = await Group.findOne({ invite_code });

    if (!group) {
      return res.status(404).json({ message: 'Group not found or invalid invite code' });
    }

    if (group.members.includes(req.user._id)) {
      return res.status(400).json({ message: 'You are already a member of this group' });
    }

    group.members.push(req.user._id);
    await group.save();

    res.status(200).json(group);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user's groups
// @route   GET /groups
// @access  Private
const getUserGroups = async (req, res) => {
  try {
    const groups = await Group.find({ members: req.user._id });
    res.status(200).json(groups);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createGroup,
  joinGroup,
  getUserGroups
};
