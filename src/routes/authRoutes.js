const express = require('express');
const router = express.Router();
const { registerUser, authUser, getUserProfile, getNotifications, markNotificationRead } = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/register', registerUser);
router.post('/login', authUser);
router.get('/profile', protect, getUserProfile);
router.get('/notifications', protect, getNotifications);
router.put('/notifications/:id', protect, markNotificationRead);

module.exports = router;
