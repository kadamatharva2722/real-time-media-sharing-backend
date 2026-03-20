const Message = require('../models/Message');
const Group = require('../models/Group');
const User = require('../models/User');
const { detectAndMatch } = require('../services/FaceService');

const userSockets = new Map(); // Map userID to socketID

const socketHandler = (io) => {
  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Register user socket
    socket.on('register_user', (userId) => {
      userSockets.set(userId, socket.id);
      socket.join(userId); // Join a personal room for direct notification
      console.log(`User ${userId} registered with socket ${socket.id}`);
    });

    socket.on('join_group_room', (groupId) => {
      socket.join(groupId);
      console.log(`Socket ${socket.id} joined group room ${groupId}`);
    });

    // Handle sending message via socket for instant delivery
    socket.on('send_media', async (data) => {
      // data: { groupId, senderId, content, type (text/image/video) }
      try {
        const group = await Group.findById(data.groupId).populate('members', 'faceEmbeddings');
        let visibleTo = [];

        // Smart Face Sharing Logic
        if (data.visibleTo && Array.isArray(data.visibleTo)) {
          // Optimized: Use pre-calculated visibility from frontend preview
          visibleTo = data.visibleTo;
        } else if (group.smartFaceSharing && (data.type === 'image' || data.type === 'multiple_images')) {
          const imageUrl = Array.isArray(data.content) ? data.content[0] : data.content;
          const matchedIds = await detectAndMatch(imageUrl, group.members);
          
          if (matchedIds !== null) {
            // Inclusion rules: Everyone in the photo + the sender
            visibleTo = [...new Set([...matchedIds, data.senderId])];
          } else {
            // Fallback: No faces detected, visible to everyone
            visibleTo = [];
          }
        }

        const message = await Message.create({
          group: data.groupId,
          sender: data.senderId,
          content: data.content,
          type: data.type,
          status: 'delivered',
          visibleTo: visibleTo.length > 0 ? visibleTo : undefined
        });
        
        const populatedMessage = await message.populate('sender', 'name email');
        
        // Broadcast logic
        if (visibleTo.length > 0) {
            // Only emit to matched users
            visibleTo.forEach(userId => {
                io.to(userId).emit('receive_media', populatedMessage);
            });
        } else {
            // Broadcast to group room (everyone)
            io.to(data.groupId).emit('receive_media', populatedMessage);
        }
      } catch (error) {
        console.error('Socket message error', error);
      }
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id}`);
      // Remove from userSockets Map
      let userToRemove = null;
      for (const [userId, socketId] of userSockets.entries()) {
        if (socketId === socket.id) {
          userToRemove = userId;
          break;
        }
      }
      if (userToRemove) {
        userSockets.delete(userToRemove);
      }
    });
  });
};

module.exports = socketHandler;
