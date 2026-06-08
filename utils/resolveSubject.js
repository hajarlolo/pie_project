const supabase = require('./supabase');
const { throwIfError } = require('./dbMapper');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value) {
    return typeof value === 'string' && UUID_RE.test(value.trim());
}

/**
 * Resolve a subjects-table id from either a personal subject id or a module id (student UI).
 * @returns {{ subjectId: string, moduleId?: string, subjectName?: string } | { error: string }}
 */
async function resolveSubjectIdForUser(userId, subjectOrModuleId, userRole, groupId) {
    const candidateId = String(subjectOrModuleId || '').trim();
    if (!isValidUuid(candidateId)) {
        return { error: 'A valid subject must be selected' };
    }

    const { data: subject, error: subjectError } = await supabase
        .from('subjects')
        .select('id, name')
        .eq('id', candidateId)
        .eq('user_id', userId)
        .maybeSingle();

    if (subjectError) throwIfError(subjectError, 'Failed to verify subject');
    if (subject) {
        return { subjectId: subject.id, subjectName: subject.name };
    }

    const { data: moduleRow, error: moduleError } = await supabase
        .from('modules')
        .select('id, name')
        .eq('id', candidateId)
        .maybeSingle();

    if (moduleError) throwIfError(moduleError, 'Failed to verify module');

    if (!moduleRow) {
        return { error: 'Subject not found. Create a personal subject first, or pick an assigned module.' };
    }

    if (userRole === 'student' && groupId) {
        const { data: assignment } = await supabase
            .from('assignments')
            .select('id')
            .eq('group_id', groupId)
            .eq('module_id', candidateId)
            .maybeSingle();

        if (!assignment) {
            return { error: 'You are not assigned to this module' };
        }
    }

    const { data: linkedSubject, error: findError } = await supabase
        .from('subjects')
        .select('id, name')
        .eq('user_id', userId)
        .eq('name', moduleRow.name)
        .maybeSingle();

    if (findError) throwIfError(findError, 'Failed to resolve subject');

    if (linkedSubject) {
        return {
            subjectId: linkedSubject.id,
            moduleId: moduleRow.id,
            subjectName: linkedSubject.name,
        };
    }

    const { data: created, error: createError } = await supabase
        .from('subjects')
        .insert([{ name: moduleRow.name, user_id: userId }])
        .select('id, name')
        .single();

    throwIfError(createError, 'Failed to create subject for module');
    return {
        subjectId: created.id,
        moduleId: moduleRow.id,
        subjectName: created.name,
    };
}

module.exports = {
    isValidUuid,
    resolveSubjectIdForUser,
};
