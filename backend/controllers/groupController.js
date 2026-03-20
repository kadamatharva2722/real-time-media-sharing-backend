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

// @desc    Get group details
// @route   GET /groups/:id
// @access  Private
const getGroupById = async (req, res) => {
  try {
    const group = await Group.findById(req.params.id)
      .populate('members', 'name email profilePic faceEmbeddings')
      .populate('admin', 'name email');
    
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }

    // Transform members to hide embeddings but show registration status
    const groupObj = group.toObject();
    groupObj.members = groupObj.members.map(member => ({
      ...member,
      hasFaceRegistered: member.faceEmbeddings && member.faceEmbeddings.length > 0,
      faceEmbeddings: undefined // Don't send embeddings to frontend
    }));
    
    res.status(200).json(groupObj);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update group details
// @route   PUT /groups/:id
// @access  Private
const updateGroup = async (req, res) => {
  try {
    const { name, groupIcon } = req.body;
    const group = await Group.findById(req.params.id);

    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }

    // Only admin can update
    if (group.admin.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only admins can edit group info' });
    }

    group.name = name || group.name;
    group.groupIcon = groupIcon !== undefined ? groupIcon : group.groupIcon;
    if (req.body.smartFaceSharing !== undefined) {
      group.smartFaceSharing = req.body.smartFaceSharing;
    }
    
    await group.save();
    
    const updatedGroup = await group.populate('members', 'name email profilePic');
    res.status(200).json(updatedGroup);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createGroup,
  joinGroup,
  getUserGroups,
  getGroupById,
  updateGroup
};
