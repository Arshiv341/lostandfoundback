const express = require('express');
const router = express.Router();
const { createClaim, getMyClaims, getItemClaims, updateClaimStatus } = require('../controllers/claimController');
const { protect } = require('../middlewares/authMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');

router.post('/', protect, upload.single('proofImage'), createClaim);
router.get('/my-claims', protect, getMyClaims);
router.get('/item/:itemId', protect, getItemClaims);
router.put('/:id/status', protect, updateClaimStatus);

module.exports = router;
