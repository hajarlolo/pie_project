const supabase = require('../utils/supabase');
const { formatDoc, formatDocs, applyPopulate, throwIfError } = require('../utils/dbMapper');
const { resolveSubjectIdForUser } = require('../utils/resolveSubject');

function getUserId(req) {
    return req.user._id || req.user.id;
}

const getTasks = async (req, res) => {
    try {
        const userId = getUserId(req);
        const { data, error } = await supabase
            .from('tasks')
            .select('*, subject:subjects(id, name)')
            .eq('user_id', userId);

        throwIfError(error, 'Failed to fetch tasks');
        res.status(200).json(formatDocs(data).map((t) => applyPopulate(t, { subjectId: 'subject' })));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const createTask = async (req, res) => {
    try {
        const { title, subjectId, date } = req.body;
        const userId = getUserId(req);

        if (!title?.trim() || !subjectId || !date) {
            return res.status(400).json({ message: 'Please add all required fields' });
        }

        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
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

        const parsedDate = new Date(date);
        if (Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({ message: 'Invalid due date' });
        }

        const { data: task, error } = await supabase
            .from('tasks')
            .insert([{
                title: title.trim(),
                subject_id: resolved.subjectId,
                date: parsedDate.toISOString(),
                user_id: userId,
            }])
            .select()
            .single();

        throwIfError(error, 'Failed to create task');
        res.status(201).json(formatDoc(task));
    } catch (error) {
        const msg = error.message || 'Server error';
        const isFk = /foreign key|invalid input syntax for type uuid/i.test(msg);
        res.status(isFk ? 400 : 500).json({
            message: isFk ? 'Invalid subject. Select a subject from the list or create one first.' : 'Server error',
            error: msg,
        });
    }
};

const updateTask = async (req, res) => {
    try {
        const userId = getUserId(req);

        const { data: task, error: fetchError } = await supabase
            .from('tasks')
            .select('*')
            .eq('id', req.params.id)
            .single();

        if (fetchError || !task) {
            return res.status(404).json({ message: 'Task not found' });
        }

        if (task.user_id !== userId) {
            return res.status(401).json({ message: 'User not authorized' });
        }

        const { data: updatedTask, error } = await supabase
            .from('tasks')
            .update({ status: 'completed' })
            .eq('id', req.params.id)
            .select()
            .single();

        throwIfError(error, 'Failed to update task');
        res.status(200).json(formatDoc(updatedTask));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    getTasks,
    createTask,
    updateTask,
};
