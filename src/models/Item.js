const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  type: { type: String, enum: ['lost', 'found'], required: true },
  category: { type: String, required: true },
  location: { type: String, required: true },
  dateLostOrFound: { type: Date, required: true },
  imageUrl: { type: String },
  imagePublicId: { type: String },
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { 
    type: String, 
    enum: ['active', 'claimed', 'resolved', 'deleted'], 
    default: 'active' 
  },
  aiTags: [{ type: String }],
  claimCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Item', itemSchema);
