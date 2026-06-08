const homeworkCoachService = require('../services/homeworkCoachService');
const { uploadMulterFile, BUCKETS } = require('../utils/storageUpload');

/**
 * Handle Homework Coach review request
 */
exports.reviewHomework = async (req, res) => {
    try {
        const { homeworkId, comment } = req.body;

        if (!homeworkId) {
            return res.status(400).json({ error: 'homeworkId is required' });
        }

        let fileUrl = null;
        if (req.file) {
            try {
                fileUrl = await uploadMulterFile(
                    req.file,
                    BUCKETS.HOMEWORKS,
                    `coach-drafts/${req.user.id || req.user._id}`
                );
            } catch (uploadError) {
                return res.status(uploadError.statusCode || 500).json({
                    error: uploadError.message || 'File upload failed',
                });
            }
        }

        if (!fileUrl && (!comment || !comment.trim())) {
            return res.status(400).json({
                error: 'Please upload a draft file or provide a comment to analyze.',
            });
        }

        const result = await homeworkCoachService.reviewHomework(homeworkId, fileUrl, comment);
        res.status(200).json(result);
    } catch (error) {
        console.error('Error in reviewHomework controller:', error);
        res.status(500).json({
            error: error.message || 'Failed to get feedback from Homework Coach',
        });
    }
};
