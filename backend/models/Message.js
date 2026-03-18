const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true }, // URL for image/video, or text
  type: { type: String, enum: ['text', 'image', 'video'], required: true },
  status: { type: String, enum: ['pending', 'delivered'], default: 'delivered' }
}, { timestamps: true });

module.exports = mongoose.model('Message', messageSchema);
