const express = require('express');
const router = express.Router();
const { getDashboardStats, getAllUsers, updateUserRole } = require('../controllers/adminController');
const { protect, authorize } = require('../middlewares/authMiddleware');

router.get('/dashboard', protect, authorize('admin', 'super-admin'), getDashboardStats);
router.get('/users', protect, authorize('super-admin'), getAllUsers);
router.put('/users/:id/role', protect, authorize('super-admin'), updateUserRole);

module.exports = router;
