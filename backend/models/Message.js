const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: mongoose.Schema.Types.Mixed, required: true }, // URL, text, or Array of URLs
  type: { type: String, enum: ['text', 'image', 'video', 'multiple_images'], required: true },
  status: { type: String, enum: ['pending', 'delivered'], default: 'delivered' },
  visibleTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // If empty, visible to all
}, { timestamps: true });

module.exports = mongoose.model('Message', messageSchema);
