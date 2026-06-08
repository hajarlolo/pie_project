const express = require('express');
const router = express.Router();
const { getResources, createResource } = require('../controllers/resourceController');
const { protect, teacherOnly } = require('../middlewares/authMiddleware');

// Get is protected (for students and teachers)
// Post is protected and teacherOnly
router.route('/').get(protect, getResources).post(protect, teacherOnly, createResource);

module.exports = router;
