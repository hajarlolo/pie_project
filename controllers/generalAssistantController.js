// generalAssistantController.js
const generalAssistantService = require('../services/generalAssistantService');

/**
 * Handle General Assistant chat request
 */
exports.chatGeneralAssistant = async (req, res) => {
    try {
        const { question } = req.body;
        
        if (!question || !question.trim()) {
            return res.status(400).json({ error: 'question is required' });
        }

        const result = await generalAssistantService.askGeneralAssistant(question);
        res.status(200).json(result);
    } catch (error) {
        console.error('Error in chatGeneralAssistant controller:', error);
        res.status(500).json({ error: error.message || 'Failed to get answer from General Assistant' });
    }
};
