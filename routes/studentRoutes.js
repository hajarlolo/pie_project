const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');
const supabase = require('../utils/supabase');
const { formatDoc, formatDocs, applyPopulate, throwIfError } = require('../utils/dbMapper');
const { uploadMulterFile, BUCKETS } = require('../utils/storageUpload');

router.get('/lessons', protect, async (req, res) => {
    try {
        if (!req.user.groupId) {
            return res.json([]);
        }
        const { data, error } = await supabase
            .from('lessons')
            .select('*, module:modules(id, name), teacher:users!lessons_teacher_id_fkey(id, name)')
            .eq('group_id', req.user.groupId)
            .order('created_at', { ascending: false });

        throwIfError(error, 'Failed to fetch lessons');
        res.json(formatDocs(data).map((l) => applyPopulate(l, { moduleId: 'module', teacherId: 'teacher' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/homework', protect, async (req, res) => {
    try {
        if (!req.user.groupId) return res.json([]);
        const { data, error } = await supabase
            .from('homeworks')
            .select('*, module:modules(id, name), teacher:users!homeworks_teacher_id_fkey(id, name)')
            .eq('group_id', req.user.groupId)
            .order('deadline', { ascending: true });

        throwIfError(error, 'Failed to fetch homework');
        res.json(formatDocs(data).map((h) => applyPopulate(h, { moduleId: 'module', teacherId: 'teacher' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/exams', protect, async (req, res) => {
    try {
        if (!req.user.groupId) return res.json([]);
        const { data, error } = await supabase
            .from('exams')
            .select('*, module:modules(id, name), teacher:users!exams_teacher_id_fkey(id, name)')
            .eq('group_id', req.user.groupId)
            .order('exam_date', { ascending: true });

        throwIfError(error, 'Failed to fetch exams');
        res.json(formatDocs(data).map((e) => applyPopulate(e, { moduleId: 'module', teacherId: 'teacher' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/profile', protect, async (req, res) => {
    try {
        const { data: userRow, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('id', req.user._id)
            .single();

        throwIfError(userError, 'User not found');

        if (!userRow.group_id) {
            return res.json({ group: null, assignments: [] });
        }

        const { data: groupRow } = await supabase
            .from('groups')
            .select('*, filiere:filieres(id, name)')
            .eq('id', userRow.group_id)
            .single();

        const group = groupRow
            ? applyPopulate(formatDoc(groupRow), { filiereId: 'filiere' })
            : null;

        const { data: assignments, error } = await supabase
            .from('assignments')
            .select('*, module:modules(id, name), teacher:users!assignments_teacher_id_fkey(id, name, email)')
            .eq('group_id', userRow.group_id);

        throwIfError(error, 'Failed to fetch assignments');

        res.json({
            group,
            assignments: formatDocs(assignments).map((a) =>
                applyPopulate(a, { moduleId: 'module', teacherId: 'teacher' })
            ),
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

router.post('/homework/:id/submit', protect, upload.single('file'), async (req, res) => {
    try {
        const { data: homeworkRow, error: hwError } = await supabase
            .from('homeworks')
            .select('*')
            .eq('id', req.params.id)
            .single();

        if (hwError || !homeworkRow) return res.status(404).json({ message: 'Homework not found' });

        const homework = formatDoc(homeworkRow);

        if (new Date() > new Date(homework.deadline)) {
            return res.status(403).json({ message: 'Deadline has passed. Submissions are no longer accepted.' });
        }

        if (String(homework.groupId) !== String(req.user.groupId)) {
            return res.status(403).json({ message: 'Not authorized for this homework' });
        }

        let fileUrl = req.body.fileUrl || null;
        if (req.file) {
            try {
                fileUrl = await uploadMulterFile(
                    req.file,
                    BUCKETS.HOMEWORKS,
                    `submissions/${req.user._id}`
                );
            } catch (uploadError) {
                return res.status(uploadError.statusCode || 500).json({
                    message: 'File upload failed',
                    error: uploadError.message,
                });
            }
        }

        if (!fileUrl) {
            return res.status(400).json({ message: 'Please provide a file or a link.' });
        }

        const { data: submission, error } = await supabase
            .from('homework_submissions')
            .upsert({
                homework_id: req.params.id,
                student_id: req.user._id,
                file_url: fileUrl,
                comment: req.body.comment || '',
            }, { onConflict: 'homework_id,student_id' })
            .select()
            .single();

        throwIfError(error, 'Failed to submit homework');
        res.status(201).json({ message: 'Submission received!', submission: formatDoc(submission) });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

router.get('/homework/:id/my-submission', protect, async (req, res) => {
    try {
        const { data: submission, error } = await supabase
            .from('homework_submissions')
            .select('*')
            .eq('homework_id', req.params.id)
            .eq('student_id', req.user._id)
            .maybeSingle();

        if (error) throw error;
        res.json(submission ? formatDoc(submission) : null);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
