const express = require('express');
const router = express.Router();
const { protect, teacherOnly } = require('../middlewares/authMiddleware');
const { getMyGroups, getGroupStudents, createLesson, getGroupLessons, getTeacherHistory, createHomework, getTeacherHomeworkHistory, createExam, getTeacherExamHistory, getHomeworkSubmissions } = require('../controllers/teacherController');
const { upload } = require('../middlewares/uploadMiddleware');

router.use(protect, teacherOnly);

router.get('/groups', getMyGroups);
router.get('/history', getTeacherHistory);
router.get('/homework/history', getTeacherHomeworkHistory);
router.get('/exams/history', getTeacherExamHistory);
router.get('/groups/:groupId/students', getGroupStudents);
router.get('/groups/:groupId/lessons', getGroupLessons);
router.post('/lessons', upload.single('file'), createLesson);
router.post('/homework', upload.single('file'), createHomework);
router.post('/exams', createExam);
router.get('/homework/:homeworkId/submissions', getHomeworkSubmissions);

module.exports = router;
