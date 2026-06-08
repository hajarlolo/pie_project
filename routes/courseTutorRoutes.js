// courseTutorRoutes.js
const express = require('express');
const router = express.Router();
const { askCourseTutor } = require('../controllers/courseTutorController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/ask', protect, askCourseTutor);

module.exports = router;
