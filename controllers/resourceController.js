const supabase = require('../utils/supabase');
const { formatDoc, formatDocs, applyPopulate, throwIfError } = require('../utils/dbMapper');

const getResources = async (req, res) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 10;
        const startIndex = (page - 1) * limit;

        const { count: total } = await supabase
            .from('resources')
            .select('*', { count: 'exact', head: true });

        const { data, error } = await supabase
            .from('resources')
            .select('*, uploader:users!resources_uploaded_by_fkey(id, name)')
            .order('created_at', { ascending: false })
            .range(startIndex, startIndex + limit - 1);

        throwIfError(error, 'Failed to fetch resources');

        const resources = formatDocs(data).map((r) => applyPopulate(r, { uploadedBy: 'uploader' }));

        res.status(200).json({
            count: resources.length,
            total: total ?? 0,
            page,
            data: resources,
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const createResource = async (req, res) => {
    try {
        const { title, description, fileUrl, subject } = req.body;

        if (!title || !fileUrl || !subject) {
            return res.status(400).json({ message: 'Please add title, fileUrl, and subject' });
        }

        const { data: resource, error } = await supabase
            .from('resources')
            .insert([{
                title,
                description,
                file_url: fileUrl,
                subject,
                uploaded_by: req.user.id,
            }])
            .select()
            .single();

        throwIfError(error, 'Failed to create resource');
        res.status(201).json(formatDoc(resource));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    getResources,
    createResource,
};
