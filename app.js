require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

app.use(cors({
  origin: [
    "http://localhost:3000",
    "https://your-frontend.vercel.app"
  ],
  credentials: true
}));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: false, limit: '20mb' }));

app.use((req, res, next) => {
    console.log(`>>> [${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

console.log("Mounting API Routes...");

app.get('/api/ping', (req, res) => res.json({ message: 'API is alive', time: new Date() }));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/school', require('./routes/schoolRoutes'));
app.use('/api/teacher', require('./routes/teacherRoutes'));
app.use('/api/student', require('./routes/studentRoutes'));
app.use('/api/subjects', require('./routes/subjectRoutes'));
app.use('/api/tasks', require('./routes/taskRoutes'));
app.use('/api/exams', require('./routes/examRoutes'));
app.use('/api/recommendations', require('./routes/recommendationRoutes'));
app.use('/api/resources', require('./routes/resourceRoutes'));
app.use('/api/users', require('./routes/userRoutes'));

app.use('/api/ai-planner', require('./routes/aiPlannerRoutes'));
app.use('/api/course-tutor', require('./routes/courseTutorRoutes'));
app.use('/api/homework-coach', require('./routes/homeworkCoachRoutes'));
app.use('/api/general-assistant', require('./routes/generalAssistantRoutes'));

app.use('/api', (req, res) => {
    console.log(`API 404: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ message: `API Route not found: ${req.method} ${req.originalUrl}` });
});

app.get('/db-schema', (req, res) => {
    const filePath = path.join(__dirname, 'db_schema.sql');
    res.type('text/sql').sendFile(filePath, (err) => {
        if (err) {
            console.error('Failed to send db_schema.sql', err);
            return res.status(500).send('Unable to retrieve schema file');
        }
    });
});

app.use(express.static(path.join(__dirname, 'frontend')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

app.use((err, req, res, next) => {
    console.error("Global Error Handler:", err.stack);
    const statusCode = res.statusCode ? res.statusCode : 500;
    res.status(statusCode).json({
        message: err.message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
    });
});

const { ensureStorageBuckets } = require('./utils/ensureStorageBuckets');

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
    console.log(`Server running on port ${PORT}`);
    const result = await ensureStorageBuckets();
    if (result.ok && result.created?.length) {
        console.log('[storage] Buckets ready:', result.created.join(', '));
    }
});
