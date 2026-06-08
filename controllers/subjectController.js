const supabase = require('../utils/supabase');
const { formatDoc, formatDocs, throwIfError } = require('../utils/dbMapper');

const getSubjects = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('subjects')
            .select('*')
            .eq('user_id', req.user._id || req.user.id);

        throwIfError(error, 'Failed to fetch subjects');
        res.status(200).json(formatDocs(data));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const createSubject = async (req, res) => {
    try {
        if (!req.body.name) {
            return res.status(400).json({ message: 'Please add a subject name' });
        }

        const { data: subject, error } = await supabase
            .from('subjects')
            .insert([{
                name: req.body.name,
                user_id: req.user._id || req.user.id,
            }])
            .select()
            .single();

        throwIfError(error, 'Failed to create subject');
        res.status(201).json(formatDoc(subject));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    getSubjects,
    createSubject,
};
