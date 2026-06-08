const supabase = require('../utils/supabase');
const { formatDoc, formatDocs, applyPopulate, throwIfError } = require('../utils/dbMapper');
const { resolveSubjectIdForUser } = require('../utils/resolveSubject');

function getUserId(req) {
    return req.user._id || req.user.id;
}

const getExams = async (req, res) => {
    try {
        const userId = getUserId(req);
        const { data, error } = await supabase
            .from('exams')
            .select('*, subject:subjects(id, name)')
            .eq('user_id', userId)
            .is('teacher_id', null)
            .order('exam_date', { ascending: true });

        throwIfError(error, 'Failed to fetch exams');
        res.status(200).json(formatDocs(data).map((e) => applyPopulate(e, { subjectId: 'subject' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const createExam = async (req, res) => {
    try {
        const { title, description, examDate, groupId, moduleId, subjectId } = req.body;
        const userId = getUserId(req);

        if (!examDate) {
            return res.status(400).json({ message: 'Please add exam date' });
        }

        const parsedDate = new Date(examDate);
        if (Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({ message: 'Invalid exam date' });
        }

        const isTeacherExam = Boolean(groupId && moduleId && title?.trim());

        if (isTeacherExam) {
            const row = {
                title: title.trim(),
                description: description?.trim() || null,
                exam_date: parsedDate.toISOString(),
                group_id: groupId,
                module_id: moduleId,
                teacher_id: userId,
                school_id: req.user.schoolId || req.user.school_id,
            };

            const { data: exam, error } = await supabase
                .from('exams')
                .insert([row])
                .select()
                .single();

            throwIfError(error, 'Failed to create exam');
            return res.status(201).json(formatDoc(exam));
        }

        if (!subjectId) {
            return res.status(400).json({ message: 'Please select a subject or module' });
        }

        const resolved = await resolveSubjectIdForUser(
            userId,
            subjectId,
            req.user.role,
            req.user.groupId || req.user.group_id
        );

        if (resolved.error) {
            return res.status(400).json({ message: resolved.error });
        }

        const examTitle = title?.trim()
            || (resolved.subjectName ? `Exam: ${resolved.subjectName}` : 'Personal Exam Reminder');

        const row = {
            title: examTitle,
            description: description?.trim() || null,
            exam_date: parsedDate.toISOString(),
            user_id: userId,
            subject_id: resolved.subjectId,
        };

        if (resolved.moduleId) {
            row.module_id = resolved.moduleId;
        }

        const { data: exam, error } = await supabase
            .from('exams')
            .insert([row])
            .select()
            .single();

        throwIfError(error, 'Failed to create exam');
        res.status(201).json(formatDoc(exam));
    } catch (error) {
        const msg = error.message || 'Server error';
        const isMissingTable = /could not find the table.*exams/i.test(msg);
        const isFk = /foreign key|invalid input syntax for type uuid/i.test(msg);
        res.status(isMissingTable ? 503 : isFk ? 400 : 500).json({
            message: isMissingTable
                ? 'Exams table is missing. Run supabase/exams-table.sql in the Supabase SQL Editor.'
                : isFk
                    ? 'Invalid subject. Select a subject from the list or create one first.'
                    : 'Failed to create exam',
            error: msg,
        });
    }
};

module.exports = {
    getExams,
    createExam,
};
