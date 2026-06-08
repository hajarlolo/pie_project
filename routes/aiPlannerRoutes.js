// aiPlannerRoutes.js
const express = require('express');
const router = express.Router();
const aiPlannerController = require('../controllers/aiPlannerController');
const { protect, teacherOnly } = require('../middlewares/authMiddleware');

router.use(protect, teacherOnly);

// Start ingestion & asynchronous chunk analysis
router.post('/ingest', aiPlannerController.startIngestion);

// Check syllabus ingestion progress and status
router.get('/ingest-status/:moduleId', aiPlannerController.getIngestionStatus);

// Save updated curriculum topic structure
router.put('/curriculum/:moduleId', aiPlannerController.saveCurriculumStructure);

// Generate planning skeleton sessions
router.post('/generate-skeleton', aiPlannerController.generateSkeletonPlan);

// Lazily generate a single session detailed pedagogical content
router.post('/sessions/:sessionId/content/:seanceNumber', aiPlannerController.generateSingleSessionContent);


// --- Legacy / Core API routes ---
// Create a new planning session
router.post('/create', aiPlannerController.createPlanning);

// Generate seance planning (Legacy router mapping)
router.post('/generate', aiPlannerController.generatePlanning);

// List sessions
router.get('/sessions', aiPlannerController.listSessions);

// Get single session
router.get('/sessions/:sessionId', aiPlannerController.getSession);

// Regenerate a specific seance
router.put('/regenerate/:seanceId', aiPlannerController.regenerateSeance);

// Validate and finalize planning
router.put('/validate/:sessionId', aiPlannerController.validatePlanning);

// Validate a specific seance
router.put('/sessions/:sessionId/validate/:seanceNumber', aiPlannerController.validateSeance);

// Update a specific seance manually
router.put('/sessions/:sessionId/update/:seanceNumber', aiPlannerController.updateSeance);

// Redo/regenerate a specific seance with AI
router.post('/sessions/:sessionId/redo/:seanceNumber', aiPlannerController.redoSeance);

module.exports = router;