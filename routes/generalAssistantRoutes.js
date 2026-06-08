// generalAssistantRoutes.js
const express = require('express');
const router = express.Router();
const { chatGeneralAssistant } = require('../controllers/generalAssistantController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/chat', protect, chatGeneralAssistant);

module.exports = router;
