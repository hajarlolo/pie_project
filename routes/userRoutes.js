const express = require('express');
const router = express.Router();
const { avatarUpload } = require('../middlewares/uploadMiddleware');
const { getStudents, getProfile, updateProfile, uploadAvatar } = require('../controllers/userController');
const { protect, teacherOnly } = require('../middlewares/authMiddleware');

// Student directory (for teachers)
router.route('/students').get(protect, teacherOnly, getStudents);

// User profile routes
router.route('/profile')
    .get(protect, getProfile)
    .put(protect, updateProfile);

router.post('/upload-avatar', protect, avatarUpload.single('file'), uploadAvatar);

module.exports = router;
