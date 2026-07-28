const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');

// @desc    Get Admin dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private/Admin
const getDashboardStats = async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments({});
    const totalLost = await Item.countDocuments({ type: 'lost', status: { $ne: 'deleted' } });
    const totalFound = await Item.countDocuments({ type: 'found', status: { $ne: 'deleted' } });
    const totalClaimed = await Item.countDocuments({ status: 'claimed' });
    
    // Recent claims
    const recentClaims = await Claim.find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('claimant', 'name email')
      .populate('item', 'title type');

    res.json({
      stats: {
        totalUsers,
        totalLost,
        totalFound,
        totalClaimed
      },
      recentClaims
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users (Super-Admin only)
// @route   GET /api/admin/users
// @access  Private/Super-Admin
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find({}).sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    next(error);
  }
};

// @desc    Update user role (Super-Admin only)
// @route   PUT /api/admin/users/:id/role
// @access  Private/Super-Admin
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['student', 'admin', 'super-admin'].includes(role)) {
      res.status(400);
      throw new Error('Invalid role value');
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    user.role = role;
    await user.save();

    res.json({ message: `User role updated to ${role}`, user });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboardStats, getAllUsers, updateUserRole };
