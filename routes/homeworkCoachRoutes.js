// homeworkCoachRoutes.js
const express = require('express');
const router = express.Router();
const { upload } = require('../middlewares/uploadMiddleware');
const { reviewHomework } = require('../controllers/homeworkCoachController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/review', protect, upload.single('submissionFile'), reviewHomework);

module.exports = router;
