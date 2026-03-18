const Message = require('../models/Message');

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
        const message = await Message.create({
          group: data.groupId,
          sender: data.senderId,
          content: data.content,
          type: data.type,
          status: 'delivered'
        });
        
        const populatedMessage = await message.populate('sender', 'name email');
        
        // Broadcast to group room
        io.to(data.groupId).emit('receive_media', populatedMessage);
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
