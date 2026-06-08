const express = require('express');
const router = express.Router();
const { protect, schoolOnly } = require('../middlewares/authMiddleware');
const schoolController = require('../controllers/schoolController');

console.log("Loading School Routes (Full Version)...");

router.use(protect, schoolOnly);

// Dashboard & Stats
router.get('/dashboard', (req, res) => schoolController.getDashboardAnalytics(req, res));

// Users Management
router.get('/users/teachers', (req, res) => schoolController.getTeachers(req, res));
router.post('/users/teachers', (req, res) => schoolController.addTeacher(req, res));
router.get('/users/students', (req, res) => schoolController.getStudents(req, res));
router.post('/users/students', (req, res) => schoolController.addStudent(req, res));
router.put('/users/:id', (req, res) => schoolController.editUser(req, res));
router.delete('/users/:id', (req, res) => schoolController.deleteUser(req, res));

// Academic Hierarchy
// FILIERES
router.get('/filieres', (req, res) => schoolController.getFilieres(req, res));
router.post('/filieres', (req, res) => schoolController.createFiliere(req, res));
router.delete('/filieres/:id', (req, res) => schoolController.deleteFiliere(req, res));

// GROUPS
router.get('/groups', (req, res) => schoolController.getGroups(req, res));
router.post('/groups', (req, res) => schoolController.createGroup(req, res));
router.delete('/groups/:id', (req, res) => schoolController.deleteGroup(req, res));

// MODULES
router.get('/modules', (req, res) => schoolController.getModules(req, res));
router.post('/modules', (req, res) => schoolController.createModule(req, res));
router.delete('/modules/:id', (req, res) => schoolController.deleteModule(req, res));

// ASSIGNMENTS
router.get('/assignments', (req, res) => schoolController.getAssignments(req, res));
router.post('/assignments', (req, res) => schoolController.createAssignment(req, res));
router.delete('/assignments/:id', (req, res) => schoolController.deleteAssignment(req, res));


module.exports = router;
