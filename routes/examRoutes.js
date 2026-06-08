const express = require('express');
const router = express.Router();
const { getExams, createExam } = require('../controllers/examController');
const { protect } = require('../middlewares/authMiddleware');

router.route('/').get(protect, getExams).post(protect, createExam);

module.exports = router;
