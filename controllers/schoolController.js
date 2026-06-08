const bcrypt = require('bcrypt');
const supabase = require('../utils/supabase');
const { formatDoc, formatDocs, applyPopulate, throwIfError } = require('../utils/dbMapper');

const getSchoolUsers = async (req, res, targetRole) => {
    try {
        const { data: users, error } = await supabase
            .from('users')
            .select('*')
            .eq('school_id', req.user.schoolId)
            .eq('role', targetRole);

        throwIfError(error, 'Failed to fetch users');

        if (targetRole === 'student') {
            const data = [];
            for (const u of users || []) {
                const { count } = await supabase
                    .from('tasks')
                    .select('*', { count: 'exact', head: true })
                    .eq('user_id', u.id)
                    .eq('status', 'completed');
                const formatted = formatDoc(u);
                delete formatted.password;
                data.push({ ...formatted, stats: { tasksCompleted: count ?? 0 } });
            }
            return res.json(data);
        }

        if (targetRole === 'teacher') {
            const data = (users || []).map((u) => {
                const formatted = formatDoc(u);
                delete formatted.password;
                return { ...formatted, stats: {} };
            });
            return res.json(data);
        }

        res.json(formatDocs(users).map((u) => {
            const { password, ...rest } = u;
            return rest;
        }));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const getTeachers = (req, res) => getSchoolUsers(req, res, 'teacher');
const getStudents = (req, res) => getSchoolUsers(req, res, 'student');

const addUser = async (req, res, targetRole) => {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) return res.status(400).json({ message: 'All fields are required' });

        const { data: emailExists } = await supabase
            .from('users')
            .select('id')
            .eq('email', email.toLowerCase())
            .maybeSingle();

        if (emailExists) return res.status(400).json({ message: 'Email already exists' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const { data: user, error } = await supabase
            .from('users')
            .insert([{
                name,
                email: email.toLowerCase(),
                password: hashedPassword,
                role: targetRole,
                school_id: req.user.schoolId,
            }])
            .select()
            .single();

        throwIfError(error, 'Failed to create user');
        const formatted = formatDoc(user);
        res.status(201).json({ _id: formatted._id, name, email, role: targetRole });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const editUser = async (req, res) => {
    try {
        const updates = {};
        const { name, email, password, groupId } = req.body;
        if (name) updates.name = name;
        if (email) updates.email = email.toLowerCase();
        if (groupId) updates.group_id = groupId;
        if (password) {
            const salt = await bcrypt.genSalt(10);
            updates.password = await bcrypt.hash(password, salt);
        }

        const { data: user, error } = await supabase
            .from('users')
            .update(updates)
            .eq('id', req.params.id)
            .eq('school_id', req.user.schoolId)
            .select()
            .single();

        if (error || !user) return res.status(404).json({ message: 'User not found' });

        const formatted = formatDoc(user);
        res.json({ _id: formatted._id, name: formatted.name, email: formatted.email, role: formatted.role });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
};

const deleteUser = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('users')
            .delete()
            .eq('id', req.params.id)
            .eq('school_id', req.user.schoolId)
            .select();

        if (error || !data || data.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json({ message: 'User removed successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
};

const addTeacher = (req, res) => addUser(req, res, 'teacher');

const addStudent = async (req, res) => {
    try {
        const { name, email, password, groupId } = req.body;
        if (!name || !email || !password) return res.status(400).json({ message: 'All fields are required' });

        const { data: emailExists } = await supabase
            .from('users')
            .select('id')
            .eq('email', email.toLowerCase())
            .maybeSingle();

        if (emailExists) return res.status(400).json({ message: 'Email already exists' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const { data: user, error } = await supabase
            .from('users')
            .insert([{
                name,
                email: email.toLowerCase(),
                password: hashedPassword,
                role: 'student',
                school_id: req.user.schoolId,
                group_id: groupId || null,
            }])
            .select()
            .single();

        throwIfError(error, 'Failed to create student');
        const formatted = formatDoc(user);
        res.status(201).json({ _id: formatted._id, name, email, role: 'student', groupId });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const getFilieres = async (req, res) => {
    try {
        console.log(`Fetching filieres for school: ${req.user.schoolId}`);
        const { data, error } = await supabase
            .from('filieres')
            .select('*')
            .eq('school_id', req.user.schoolId);

        throwIfError(error, 'Error fetching filieres');
        res.json(formatDocs(data));
    } catch (err) {
        console.error("Fetch Filieres Error:", err);
        res.status(500).json({ message: 'Error fetching filieres' });
    }
};

const createFiliere = async (req, res) => {
    try {
        console.log(`Creating filiere: ${req.body.name} for school: ${req.user.schoolId}`);
        const { data, error } = await supabase
            .from('filieres')
            .insert([{ name: req.body.name, school_id: req.user.schoolId }])
            .select()
            .single();

        throwIfError(error, 'Error creating filiere');
        res.status(201).json(formatDoc(data));
    } catch (err) {
        console.error("Create Filiere Error:", err);
        res.status(500).json({ message: 'Error creating filiere' });
    }
};

const deleteFiliere = async (req, res) => {
    try {
        await supabase
            .from('filieres')
            .delete()
            .eq('id', req.params.id)
            .eq('school_id', req.user.schoolId);
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting filiere' });
    }
};

const getGroups = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('groups')
            .select('*, filiere:filieres(id, name)')
            .eq('school_id', req.user.schoolId);

        throwIfError(error, 'Error fetching groups');
        res.json(formatDocs(data).map((g) => applyPopulate(g, { filiereId: 'filiere' })));
    } catch (err) {
        res.status(500).json({ message: 'Error fetching groups' });
    }
};

const createGroup = async (req, res) => {
    try {
        const { name, filiereId } = req.body;
        const { data, error } = await supabase
            .from('groups')
            .insert([{ name, filiere_id: filiereId, school_id: req.user.schoolId }])
            .select()
            .single();

        throwIfError(error, 'Error creating group');
        res.status(201).json(formatDoc(data));
    } catch (err) {
        res.status(500).json({ message: 'Error creating group' });
    }
};

const deleteGroup = async (req, res) => {
    try {
        await supabase
            .from('groups')
            .delete()
            .eq('id', req.params.id)
            .eq('school_id', req.user.schoolId);
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting group' });
    }
};

const getModules = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('modules')
            .select('*, filiere:filieres(id, name)')
            .eq('school_id', req.user.schoolId);

        throwIfError(error, 'Error fetching modules');
        res.json(formatDocs(data).map((m) => applyPopulate(m, { filiereId: 'filiere' })));
    } catch (err) {
        res.status(500).json({ message: 'Error fetching modules' });
    }
};

const createModule = async (req, res) => {
    try {
        const { name, filiereId, description } = req.body;
        const { data, error } = await supabase
            .from('modules')
            .insert([{
                name,
                filiere_id: filiereId,
                school_id: req.user.schoolId,
                description: description ?? '',
            }])
            .select()
            .single();

        throwIfError(error, 'Error creating module');
        res.status(201).json(formatDoc(data));
    } catch (err) {
        res.status(500).json({ message: 'Error creating module' });
    }
};

const deleteModule = async (req, res) => {
    try {
        await supabase
            .from('modules')
            .delete()
            .eq('id', req.params.id)
            .eq('school_id', req.user.schoolId);
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting module' });
    }
};

const getAssignments = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('assignments')
            .select('*, teacher:users!assignments_teacher_id_fkey(id, name), group:groups(id, name), module:modules(id, name)')
            .eq('school_id', req.user.schoolId);

        throwIfError(error, 'Error fetching assignments');
        res.json(formatDocs(data).map((a) => applyPopulate(a, {
            teacherId: 'teacher',
            groupId: 'group',
            moduleId: 'module',
        })));
    } catch (err) {
        res.status(500).json({ message: 'Error fetching assignments' });
    }
};

const createAssignment = async (req, res) => {
    try {
        const { teacherId, groupId, moduleId } = req.body;
        const { data, error } = await supabase
            .from('assignments')
            .insert([{
                teacher_id: teacherId,
                group_id: groupId,
                module_id: moduleId,
                school_id: req.user.schoolId,
            }])
            .select()
            .single();

        throwIfError(error, 'Error creating assignment');
        res.status(201).json(formatDoc(data));
    } catch (err) {
        res.status(500).json({ message: 'Error creating assignment' });
    }
};

const deleteAssignment = async (req, res) => {
    try {
        await supabase
            .from('assignments')
            .delete()
            .eq('id', req.params.id)
            .eq('school_id', req.user.schoolId);
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting assignment' });
    }
};

const getDashboardAnalytics = async (req, res) => {
    try {
        const schoolId = req.user.schoolId;

        const countUsers = async (role) => {
            const { count } = await supabase
                .from('users')
                .select('*', { count: 'exact', head: true })
                .eq('school_id', schoolId)
                .eq('role', role);
            return count ?? 0;
        };

        const countTable = async (table) => {
            const { count } = await supabase
                .from(table)
                .select('*', { count: 'exact', head: true })
                .eq('school_id', schoolId);
            return count ?? 0;
        };

        res.json({
            teachers: await countUsers('teacher'),
            students: await countUsers('student'),
            filieres: await countTable('filieres'),
            groups: await countTable('groups'),
            modules: await countTable('modules'),
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getTeachers, getStudents, addTeacher, addStudent, editUser, deleteUser, getDashboardAnalytics,
    getFilieres, createFiliere, deleteFiliere,
    getGroups, createGroup, deleteGroup,
    getModules, createModule, deleteModule,
    getAssignments, createAssignment, deleteAssignment,
};
