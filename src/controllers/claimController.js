const Claim = require('../models/Claim');
const Item = require('../models/Item');
const Notification = require('../models/Notification');
const { uploadToCloudinary } = require('../middlewares/uploadMiddleware');

// @desc    Submit a claim for a found item
// @route   POST /api/claims
// @access  Private
const createClaim = async (req, res, next) => {
  try {
    const { itemId, proofOfOwnership } = req.body;

    const item = await Item.findById(itemId);
    if (!item) {
      res.status(404);
      throw new Error('Item not found');
    }

    if (item.type !== 'found') {
      res.status(400);
      throw new Error('You can only claim found items');
    }

    if (item.status !== 'active') {
      res.status(400);
      throw new Error('This item is no longer available to be claimed');
    }

    // Check if user already claimed this item
    const existingClaim = await Claim.findOne({ item: itemId, claimant: req.user._id });
    if (existingClaim) {
      res.status(400);
      throw new Error('You have already submitted a claim for this item');
    }

    let proofImageUrl = '';
    let proofImagePublicId = '';

    if (req.file) {
      const cloudinaryResult = await uploadToCloudinary(req.file.buffer, 'claim-proofs');
      proofImageUrl = cloudinaryResult.secure_url;
      proofImagePublicId = cloudinaryResult.public_id;
    }

    const claim = await Claim.create({
      item: itemId,
      claimant: req.user._id,
      proofOfOwnership,
      proofImageUrl,
      proofImagePublicId
    });

    // Increment item claim count
    item.claimCount += 1;
    await item.save();

    // Create notification for the item reporter
    await Notification.create({
      recipient: item.reporter,
      title: 'New Claim Submitted',
      message: `A new claim has been submitted for your found item "${item.title}". Please review the proof.`,
      type: 'new_claim',
      relatedItem: item._id,
      relatedClaim: claim._id
    });

    res.status(201).json(claim);
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's submitted claims
// @route   GET /api/claims/my-claims
// @access  Private
const getMyClaims = async (req, res, next) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'item',
        populate: { path: 'reporter', select: 'name email' }
      });
    res.json(claims);
  } catch (error) {
    next(error);
  }
};

// @desc    Get claims for a specific item
// @route   GET /api/claims/item/:itemId
// @access  Private
const getItemClaims = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.itemId);
    if (!item) {
      res.status(404);
      throw new Error('Item not found');
    }

    // Only item reporter or admin can see claims
    if (item.reporter.toString() !== req.user._id.toString() && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      res.status(403);
      throw new Error('Not authorized to view claims for this item');
    }

    const claims = await Claim.find({ item: req.params.itemId })
      .sort({ createdAt: -1 })
      .populate('claimant', 'name email collegeId phoneNumber');

    res.json(claims);
  } catch (error) {
    next(error);
  }
};

// @desc    Review & update claim status (Approve/Reject)
// @route   PUT /api/claims/:id/status
// @access  Private
const updateClaimStatus = async (req, res, next) => {
  try {
    const { status, adminNotes } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      res.status(400);
      throw new Error('Invalid status. Choose approved or rejected');
    }

    const claim = await Claim.findById(req.params.id).populate('item');
    if (!claim) {
      res.status(404);
      throw new Error('Claim not found');
    }

    const item = claim.item;

    // Only item reporter or admin can process claim
    if (item.reporter.toString() !== req.user._id.toString() && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      res.status(403);
      throw new Error('Not authorized to process this claim');
    }

    if (claim.status !== 'pending') {
      res.status(400);
      throw new Error('This claim has already been resolved');
    }

    claim.status = status;
    claim.adminNotes = adminNotes || '';
    claim.resolvedBy = req.user._id;
    claim.resolvedAt = Date.now();
    await claim.save();

    if (status === 'approved') {
      // Update item status to claimed
      item.status = 'claimed';
      await item.save();

      // Reject all other pending claims for this item
      await Claim.updateMany(
        { item: item._id, _id: { $ne: claim._id }, status: 'pending' },
        { 
          status: 'rejected', 
          adminNotes: 'Another claim was approved for this item.',
          resolvedBy: req.user._id,
          resolvedAt: Date.now()
        }
      );

      // Notify the approved claimant
      await Notification.create({
        recipient: claim.claimant,
        title: 'Claim Approved!',
        message: `Your claim for "${item.title}" has been APPROVED. Please visit the admin desk or contact the reporter to retrieve it. Note: ${adminNotes || 'None'}`,
        type: 'claim_status',
        relatedItem: item._id,
        relatedClaim: claim._id
      });
    } else {
      // Notify the rejected claimant
      await Notification.create({
        recipient: claim.claimant,
        title: 'Claim Rejected',
        message: `Your claim for "${item.title}" has been rejected. Reason: ${adminNotes || 'No reason provided.'}`,
        type: 'claim_status',
        relatedItem: item._id,
        relatedClaim: claim._id
      });
    }

    res.json(claim);
  } catch (error) {
    next(error);
  }
};

module.exports = { createClaim, getMyClaims, getItemClaims, updateClaimStatus };
