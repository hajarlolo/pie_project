const supabase = require('../utils/supabase');
const { formatDoc, throwIfError } = require('../utils/dbMapper');

const getRecommendations = async (req, res) => {
    try {
        const userId = req.user.id;

        const today = new Date();
        const threeDaysFromNow = new Date(today);
        threeDaysFromNow.setDate(today.getDate() + 3);

        const { data: upcomingExams, error: examsError } = await supabase
            .from('exams')
            .select('*, subject:subjects(id, name)')
            .eq('user_id', userId)
            .gte('exam_date', today.toISOString())
            .lte('exam_date', threeDaysFromNow.toISOString());

        throwIfError(examsError, 'Failed to fetch exams');

        let todayFocus = "General Review";
        let reason = "No immediate exams";

        if (upcomingExams && upcomingExams.length > 0) {
            const exam = formatDoc(upcomingExams[0]);
            const subject = upcomingExams[0].subject;
            todayFocus = subject ? subject.name : todayFocus;
            const examDate = new Date(exam.examDate);
            const daysLeft = Math.ceil((examDate - today) / (1000 * 60 * 60 * 24));
            reason = `Exam in ${daysLeft} day(s)`;
        }

        const { data: pendingTasks, error: tasksError } = await supabase
            .from('tasks')
            .select('subject_id')
            .eq('user_id', userId)
            .eq('status', 'pending');

        throwIfError(tasksError, 'Failed to fetch tasks');

        const subjectCounts = {};
        (pendingTasks || []).forEach((t) => {
            const sid = t.subject_id;
            subjectCounts[sid] = (subjectCounts[sid] || 0) + 1;
        });

        const weakSubjects = [];
        for (const [subjectId, count] of Object.entries(subjectCounts)) {
            if (count > 2) {
                const { data: subject } = await supabase
                    .from('subjects')
                    .select('name')
                    .eq('id', subjectId)
                    .single();

                if (subject) {
                    weakSubjects.push({
                        name: subject.name,
                        pendingTasksCount: count,
                        score: count * 10,
                    });
                }
            }
        }

        res.status(200).json({
            todayFocus,
            reason,
            weakSubjects: weakSubjects.map((s) => s.name),
            weakSubjectDetails: weakSubjects,
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    getRecommendations,
};
