const supabase = require('../utils/supabase');
const { formatDoc, formatDocs, applyPopulate, throwIfError } = require('../utils/dbMapper');
const { uploadMulterFile, BUCKETS } = require('../utils/storageUpload');

async function resolveUploadedFileUrl(req, bucket, pathPrefix) {
    if (!req.file) return undefined;
    try {
        return await uploadMulterFile(req.file, bucket, pathPrefix);
    } catch (uploadError) {
        const err = new Error(uploadError.message || 'File upload failed');
        err.statusCode = uploadError.statusCode || 500;
        err.isUploadError = true;
        throw err;
    }
}

const getMyGroups = async (req, res) => {
    try {
        const { data: assignments, error } = await supabase
            .from('assignments')
            .select('*, group:groups(*), module:modules(*)')
            .eq('teacher_id', req.user._id);

        throwIfError(error, 'Failed to fetch assignments');

        const groupsMap = {};
        (assignments || []).forEach((a) => {
            const formatted = applyPopulate(formatDoc(a), { groupId: 'group', moduleId: 'module' });
            const groupId = formatted.groupId?._id;
            if (!groupId) return;

            if (!groupsMap[groupId]) {
                groupsMap[groupId] = {
                    group: formatted.groupId,
                    modules: [],
                };
            }
            groupsMap[groupId].modules.push(formatted.moduleId);
        });

        res.json(Object.values(groupsMap));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const getGroupStudents = async (req, res) => {
    try {
        const { groupId } = req.params;

        const { data: isAssigned } = await supabase
            .from('assignments')
            .select('id')
            .eq('teacher_id', req.user._id)
            .eq('group_id', groupId)
            .maybeSingle();

        if (!isAssigned) {
            return res.status(403).json({ message: 'Not authorized for this group' });
        }

        const { data: students, error } = await supabase
            .from('users')
            .select('*')
            .eq('group_id', groupId)
            .eq('role', 'student');

        throwIfError(error, 'Failed to fetch students');
        res.json(formatDocs(students).map((u) => {
            const { password, ...rest } = u;
            return rest;
        }));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const createLesson = async (req, res) => {
    try {
        const { title, content, groupId, moduleId, fileUrl: existingUrl } = req.body;

        let finalFileUrl = existingUrl;
        if (req.file) {
            const uploadedUrl = await resolveUploadedFileUrl(
                req,
                BUCKETS.COURSE_FILES,
                `lessons/${req.user.schoolId || req.user._id}`
            );
            finalFileUrl = uploadedUrl;
        }

        const { data: isAssigned } = await supabase
            .from('assignments')
            .select('id')
            .eq('teacher_id', req.user._id)
            .eq('group_id', groupId)
            .eq('module_id', moduleId)
            .maybeSingle();

        if (!isAssigned) {
            return res.status(403).json({ message: 'Not authorized for this group/module' });
        }

        const { data: lesson, error } = await supabase
            .from('lessons')
            .insert([{
                title,
                content,
                file_url: finalFileUrl,
                group_id: groupId,
                module_id: moduleId,
                teacher_id: req.user._id,
                school_id: req.user.schoolId,
            }])
            .select()
            .single();

        throwIfError(error, 'Failed to create lesson');
        res.status(201).json(formatDoc(lesson));
    } catch (error) {
        if (error.isUploadError) {
            return res.status(error.statusCode || 500).json({
                message: 'File upload failed',
                error: error.message,
            });
        }
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const getGroupLessons = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { data, error } = await supabase
            .from('lessons')
            .select('*, module:modules(id, name), teacher:users!lessons_teacher_id_fkey(id, name)')
            .eq('group_id', groupId);

        throwIfError(error, 'Failed to fetch lessons');
        res.json(formatDocs(data).map((l) => applyPopulate(l, { moduleId: 'module', teacherId: 'teacher' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const getTeacherHistory = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('lessons')
            .select('*, group:groups(id, name), module:modules(id, name)')
            .eq('teacher_id', req.user._id)
            .order('created_at', { ascending: false });

        throwIfError(error, 'Failed to fetch history');
        res.json(formatDocs(data).map((l) => applyPopulate(l, { groupId: 'group', moduleId: 'module' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const getTeacherHomeworkHistory = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('homeworks')
            .select('*, group:groups(id, name), module:modules(id, name)')
            .eq('teacher_id', req.user._id)
            .order('deadline', { ascending: true });

        throwIfError(error, 'Failed to fetch homework');
        res.json(formatDocs(data).map((h) => applyPopulate(h, { groupId: 'group', moduleId: 'module' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const createHomework = async (req, res) => {
    try {
        const { title, instructions, groupId, moduleId, deadline, fileUrl: existingUrl } = req.body;

        let finalFileUrl = existingUrl;
        if (req.file) {
            const uploadedUrl = await resolveUploadedFileUrl(
                req,
                BUCKETS.HOMEWORKS,
                `assignments/${req.user._id}`
            );
            finalFileUrl = uploadedUrl;
        }

        const { data: isAssigned } = await supabase
            .from('assignments')
            .select('id')
            .eq('teacher_id', req.user._id)
            .eq('group_id', groupId)
            .eq('module_id', moduleId)
            .maybeSingle();

        if (!isAssigned) {
            return res.status(403).json({ message: 'Not authorized for this group/module' });
        }

        const { data: homework, error } = await supabase
            .from('homeworks')
            .insert([{
                title,
                instructions,
                file_url: finalFileUrl,
                deadline,
                group_id: groupId,
                module_id: moduleId,
                teacher_id: req.user._id,
                school_id: req.user.schoolId,
            }])
            .select()
            .single();

        throwIfError(error, 'Failed to create homework');
        res.status(201).json(formatDoc(homework));
    } catch (error) {
        if (error.isUploadError) {
            return res.status(error.statusCode || 500).json({
                message: 'File upload failed',
                error: error.message,
            });
        }
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const getTeacherExamHistory = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('exams')
            .select('*, group:groups(id, name), module:modules(id, name)')
            .eq('teacher_id', req.user._id)
            .order('exam_date', { ascending: true });

        throwIfError(error, 'Failed to fetch exams');
        res.json(formatDocs(data).map((e) => applyPopulate(e, { groupId: 'group', moduleId: 'module' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const createExam = async (req, res) => {
    try {
        const { title, description, groupId, moduleId, examDate } = req.body;
        const teacherId = req.user._id || req.user.id;

        if (!title?.trim() || !groupId || !moduleId || !examDate) {
            return res.status(400).json({
                message: 'Title, group, module, and exam date are required',
            });
        }

        const { data: assignment, error: assignError } = await supabase
            .from('assignments')
            .select('id, school_id')
            .eq('teacher_id', teacherId)
            .eq('group_id', groupId)
            .eq('module_id', moduleId)
            .maybeSingle();

        if (assignError) throwIfError(assignError, 'Failed to verify assignment');
        if (!assignment) {
            return res.status(403).json({ message: 'Not authorized for this group/module' });
        }

        const schoolId = req.user.schoolId || assignment.school_id;
        if (!schoolId) {
            return res.status(400).json({ message: 'Teacher school is not configured' });
        }

        const { data: exam, error } = await supabase
            .from('exams')
            .insert([{
                title: title.trim(),
                description: description?.trim() || null,
                exam_date: new Date(examDate).toISOString(),
                group_id: groupId,
                module_id: moduleId,
                teacher_id: teacherId,
                school_id: schoolId,
            }])
            .select()
            .single();

        throwIfError(error, 'Failed to create exam');
        res.status(201).json(formatDoc(exam));
    } catch (error) {
        const msg = error.message || 'Server error';
        const isMissingTable = /could not find the table.*exams/i.test(msg);
        res.status(isMissingTable ? 503 : 500).json({
            message: isMissingTable
                ? 'Exams table is missing. Run supabase/exams-table.sql in the Supabase SQL Editor.'
                : 'Server error',
            error: msg,
        });
    }
};

const getHomeworkSubmissions = async (req, res) => {
    try {
        const { homeworkId } = req.params;

        const { data: homeworkRow, error: hwError } = await supabase
            .from('homeworks')
            .select('*, group:groups(id, name), module:modules(id, name)')
            .eq('id', homeworkId)
            .eq('teacher_id', req.user._id)
            .single();

        if (hwError || !homeworkRow) {
            return res.status(404).json({ message: 'Homework not found or not authorized' });
        }

        const homework = applyPopulate(formatDoc(homeworkRow), { groupId: 'group', moduleId: 'module' });

        const { data: submissions, error } = await supabase
            .from('homework_submissions')
            .select('*, student:users!homework_submissions_student_id_fkey(id, name, email)')
            .eq('homework_id', homeworkId)
            .order('created_at', { ascending: false });

        throwIfError(error, 'Failed to fetch submissions');
        const formattedSubmissions = formatDocs(submissions).map((s) =>
            applyPopulate(s, { studentId: 'student' })
        );

        res.json({ homework, submissions: formattedSubmissions });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    getMyGroups,
    getGroupStudents,
    createLesson,
    getGroupLessons,
    getTeacherHistory,
    createHomework,
    getTeacherHomeworkHistory,
    createExam,
    getTeacherExamHistory,
    getHomeworkSubmissions,
};
