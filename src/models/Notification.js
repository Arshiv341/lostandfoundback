const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['ai_match', 'claim_status', 'new_claim', 'general'], 
    required: true 
  },
  relatedItem: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
  relatedClaim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim' },
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Notification', notificationSchema);
