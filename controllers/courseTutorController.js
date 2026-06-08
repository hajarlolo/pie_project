// courseTutorController.js
const courseTutorService = require('../services/courseTutorService');

/**
 * Handle ask Course Tutor request
 */
exports.askCourseTutor = async (req, res) => {
    try {
        const { moduleId, question } = req.body;
        
        if (!moduleId) {
            return res.status(400).json({ error: 'moduleId is required' });
        }
        if (!question || !question.trim()) {
            return res.status(400).json({ error: 'question is required' });
        }

        const result = await courseTutorService.askCourseTutor(moduleId, question);
        res.status(200).json(result);
    } catch (error) {
        console.error('Error in askCourseTutor controller:', error);
        res.status(500).json({ error: error.message || 'Failed to get answer from Course Tutor' });
    }
};
