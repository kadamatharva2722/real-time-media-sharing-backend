const Message = require('../models/Message');
const Group = require('../models/Group');

// @desc    Send a message
// @route   POST /messages/send
// @access  Private
const sendMessage = async (req, res) => {
  try {
    const { groupId, content, type } = req.body;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: 'Group not found' });
    if (!group.members.includes(req.user._id)) return res.status(403).json({ message: 'Not a member of this group' });

    const message = await Message.create({
      group: groupId,
      sender: req.user._id,
      content,
      type,
    });

    const populatedMessage = await message.populate('sender', 'name email');

    res.status(201).json(populatedMessage);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all messages for a group
// @route   GET /messages/group/:groupId
// @access  Private
const getGroupMessages = async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: 'Group not found' });
    if (!group.members.includes(req.user._id)) return res.status(403).json({ message: 'Not a member of this group' });

    const messages = await Message.find({ 
      group: groupId,
      $or: [
        { visibleTo: { $size: 0 } }, // Visible to all
        { visibleTo: req.user._id }, // User is in the visibleTo list
        { sender: req.user._id }      // User is the sender
      ]
    }).populate('sender', 'name email').populate('visibleTo', 'name').sort('createdAt');
    
    // Also mark pending messages as delivered for this user if needed (offline support implementation)
    // In a full implementation, we might track delivery per user, but for simplicity here we assume if they fetch it, they get it.

    res.status(200).json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  sendMessage,
  getGroupMessages
};
