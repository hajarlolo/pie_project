const supabase = require('../utils/supabase');
const {
    formatDoc,
    formatDocs,
    omitPassword,
    applyPopulate,
    throwIfError,
} = require('../utils/dbMapper');
const { uploadMulterFile, BUCKETS } = require('../utils/storageUpload');

const getStudents = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('users')
            .select('*')
            .eq('school_id', req.user.schoolId)
            .eq('role', 'student')
            .order('created_at', { ascending: false });

        throwIfError(error, 'Failed to fetch students');
        res.status(200).json(formatDocs(data).map((u) => {
            const { password, ...rest } = u;
            return rest;
        }));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const getProfile = async (req, res) => {
    try {
        const { data: userRow, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', req.user.id)
            .single();

        throwIfError(error, 'User not found');
        if (!userRow) return res.status(404).json({ message: 'User not found' });

        let result = omitPassword(userRow);

        if (userRow.role === 'student') {
            if (userRow.group_id) {
                const { data: group } = await supabase
                    .from('groups')
                    .select('*, filiere:filieres(id, name)')
                    .eq('id', userRow.group_id)
                    .single();

                if (group) {
                    const groupDoc = applyPopulate(formatDoc(group), { filiereId: 'filiere' });
                    result.groupId = groupDoc;
                }
            }

            const groupId = userRow.group_id;
            const countForGroup = async (table) => {
                if (!groupId) return 0;
                const { count } = await supabase
                    .from(table)
                    .select('*', { count: 'exact', head: true })
                    .eq('group_id', groupId);
                return count ?? 0;
            };

            const { count: resourcesCount } = await supabase
                .from('resources')
                .select('*', { count: 'exact', head: true });

            const [lessonsCount, homeworksCount, examsCount] = await Promise.all([
                countForGroup('lessons'),
                countForGroup('homeworks'),
                countForGroup('exams'),
            ]);

            result.stats = {
                lessonsCount,
                homeworksCount,
                examsCount,
                resourcesCount: resourcesCount ?? 0,
            };
        } else if (userRow.role === 'teacher') {
            const { data: assignments } = await supabase
                .from('assignments')
                .select('*, group:groups(id, name), module:modules(id, name)')
                .eq('teacher_id', req.user.id);

            const modulesMap = {};
            const groupsMap = {};
            (assignments || []).forEach((a) => {
                const formatted = applyPopulate(formatDoc(a), {
                    groupId: 'group',
                    moduleId: 'module',
                });
                if (formatted.moduleId) modulesMap[formatted.moduleId._id] = formatted.moduleId.name;
                if (formatted.groupId) groupsMap[formatted.groupId._id] = formatted.groupId.name;
            });

            result.stats = {
                assignmentsCount: (assignments || []).length,
                modulesCount: Object.keys(modulesMap).length,
                groupsCount: Object.keys(groupsMap).length,
            };
            result.modules = Object.entries(modulesMap).map(([id, name]) => ({ _id: id, name }));
            result.groups = Object.entries(groupsMap).map(([id, name]) => ({ _id: id, name }));
        } else if (userRow.role === 'school') {
            let school = null;
            if (userRow.school_id) {
                const { data: schoolRow } = await supabase
                    .from('schools')
                    .select('*')
                    .eq('id', userRow.school_id)
                    .single();
                school = formatDoc(schoolRow);
            }

            const countUsers = async (role) => {
                const { count } = await supabase
                    .from('users')
                    .select('*', { count: 'exact', head: true })
                    .eq('school_id', userRow.school_id)
                    .eq('role', role);
                return count ?? 0;
            };

            const countTable = async (table) => {
                const { count } = await supabase
                    .from(table)
                    .select('*', { count: 'exact', head: true })
                    .eq('school_id', userRow.school_id);
                return count ?? 0;
            };

            result.school = school;
            result.stats = {
                teachersCount: await countUsers('teacher'),
                studentsCount: await countUsers('student'),
                filieresCount: await countTable('filieres'),
                groupsCount: await countTable('groups'),
                modulesCount: await countTable('modules'),
            };
        }

        res.json(result);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const updateProfile = async (req, res) => {
    try {
        const { data: userRow, error: fetchError } = await supabase
            .from('users')
            .select('*')
            .eq('id', req.user.id)
            .single();

        throwIfError(fetchError, 'User not found');
        if (!userRow) return res.status(404).json({ message: 'User not found' });

        const {
            name,
            photoUrl,
            firstName,
            lastName,
            gender,
            birthDate,
            phone,
            address,
            bio,
            studentCode,
            parentName,
            parentPhone,
            emergencyContact,
            teacherCode,
            specialization,
            qualification,
            experienceYears,
            schoolName,
            schoolAddress,
            schoolEmail,
            schoolPhone,
            logoUrl,
            website,
            city,
            country,
            description,
        } = req.body;

        const updates = {};

        if (name !== undefined) updates.name = name;
        if (photoUrl !== undefined) updates.photo_url = photoUrl;
        if (firstName !== undefined) updates.first_name = firstName;
        if (lastName !== undefined) updates.last_name = lastName;
        if (gender !== undefined) updates.gender = gender;
        if (birthDate !== undefined) updates.birth_date = birthDate ? new Date(birthDate).toISOString() : null;
        if (phone !== undefined) updates.phone = phone;
        if (address !== undefined) updates.address = address;
        if (bio !== undefined) updates.bio = bio;

        if (name === undefined && (firstName !== undefined || lastName !== undefined)) {
            const fn = firstName !== undefined ? firstName : (userRow.first_name || '');
            const ln = lastName !== undefined ? lastName : (userRow.last_name || '');
            updates.name = `${fn} ${ln}`.trim();
        }

        if (userRow.role === 'student') {
            if (studentCode !== undefined) updates.student_code = studentCode;
            if (parentName !== undefined) updates.parent_name = parentName;
            if (parentPhone !== undefined) updates.parent_phone = parentPhone;
            if (emergencyContact !== undefined) updates.emergency_contact = emergencyContact;
        } else if (userRow.role === 'teacher') {
            if (teacherCode !== undefined) updates.teacher_code = teacherCode;
            if (specialization !== undefined) updates.specialization = specialization;
            if (qualification !== undefined) updates.qualification = qualification;
            if (experienceYears !== undefined) updates.experience_years = Number(experienceYears) || 0;
        } else if (userRow.role === 'school' && userRow.school_id) {
            const schoolUpdates = {};
            if (schoolName !== undefined) schoolUpdates.name = schoolName;
            if (schoolAddress !== undefined) schoolUpdates.address = schoolAddress;
            if (schoolEmail !== undefined) schoolUpdates.email = schoolEmail;
            if (schoolPhone !== undefined) schoolUpdates.phone = schoolPhone;
            if (logoUrl !== undefined) schoolUpdates.logo_url = logoUrl;
            if (website !== undefined) schoolUpdates.website = website;
            if (city !== undefined) schoolUpdates.city = city;
            if (country !== undefined) schoolUpdates.country = country;
            if (description !== undefined) schoolUpdates.description = description;

            if (Object.keys(schoolUpdates).length > 0) {
                await supabase
                    .from('schools')
                    .update(schoolUpdates)
                    .eq('id', userRow.school_id);
            }
        }

        if (Object.keys(updates).length > 0) {
            const { error: updateError } = await supabase
                .from('users')
                .update(updates)
                .eq('id', req.user.id);

            throwIfError(updateError, 'Failed to update profile');
        }

        return getProfile(req, res);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const uploadAvatar = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'Please upload a file' });
        }

        const url = await uploadMulterFile(
            req.file,
            BUCKETS.AVATARS,
            `users/${req.user.id || req.user._id}`
        );

        res.json({ url });
    } catch (error) {
        res.status(error.statusCode || 500).json({
            message: 'Upload failed',
            error: error.message,
        });
    }
};

module.exports = {
    getStudents,
    getProfile,
    updateProfile,
    uploadAvatar,
};
