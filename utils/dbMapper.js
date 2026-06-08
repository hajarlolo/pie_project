function snakeToCamel(str) {
    return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function camelToSnake(str) {
    return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function toCamelCaseKeys(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) return obj.map(toCamelCaseKeys);
    if (obj instanceof Date) return obj;
    if (typeof obj !== 'object') return obj;

    const result = {};
    for (const [key, value] of Object.entries(obj)) {
        result[snakeToCamel(key)] = toCamelCaseKeys(value);
    }
    return result;
}

function toSnakeCaseKeys(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) return obj.map(toSnakeCaseKeys);
    if (obj instanceof Date) return obj.toISOString();
    if (typeof obj !== 'object') return obj;

    const result = {};
    for (const [key, value] of Object.entries(obj)) {
        if (key === '_id') {
            result.id = value;
            continue;
        }
        result[camelToSnake(key)] = toSnakeCaseKeys(value);
    }
    return result;
}

function formatDoc(row) {
    if (!row) return null;
    const doc = toCamelCaseKeys(row);
    if (doc.id !== undefined) {
        doc._id = doc.id;
    }
    return doc;
}

function formatDocs(rows) {
    return (rows || []).map(formatDoc);
}

function omitPassword(user) {
    if (!user) return null;
    const doc = formatDoc(user);
    delete doc.password;
    return doc;
}

function toDbRow(obj) {
    if (!obj) return {};
    const copy = { ...obj };
    if (copy._id && !copy.id) {
        copy.id = copy._id;
    }
    delete copy._id;
    delete copy.createdAt;
    delete copy.updatedAt;
    delete copy.__v;
    return toSnakeCaseKeys(copy);
}

function applyPopulate(doc, mappings) {
    if (!doc) return doc;
    for (const [field, joinKey] of Object.entries(mappings)) {
        if (doc[joinKey] !== undefined && doc[joinKey] !== null) {
            doc[field] = formatDoc(doc[joinKey]);
            delete doc[joinKey];
        }
    }
    return doc;
}

function formatModuleContent(row) {
    const doc = formatDoc(row);
    const meta = doc.metadata && typeof doc.metadata === 'object' ? doc.metadata : {};

    if (meta.rawText !== undefined) doc.rawText = meta.rawText;
    if (meta.filePath !== undefined) doc.filePath = meta.filePath;
    if (meta.chunks !== undefined) doc.chunks = meta.chunks;
    if (meta.ingestionStatus !== undefined) doc.ingestionStatus = meta.ingestionStatus;
    if (meta.ingestionProgress !== undefined) doc.ingestionProgress = meta.ingestionProgress;

    if (!doc.ingestionStatus) doc.ingestionStatus = 'idle';
    if (doc.ingestionProgress === undefined) doc.ingestionProgress = 0;
    if (!doc.extractedTopics) doc.extractedTopics = [];
    if (!doc.chunks) doc.chunks = [];
    if (!doc.metadata) doc.metadata = {};

    return doc;
}

function moduleContentToDb(data) {
    const existingMeta = data.metadata && typeof data.metadata === 'object' ? { ...data.metadata } : {};
    const metadata = {
        ...existingMeta,
        ...(data.rawText !== undefined ? { rawText: data.rawText } : {}),
        ...(data.filePath !== undefined ? { filePath: data.filePath } : {}),
        ...(data.chunks !== undefined ? { chunks: data.chunks } : {}),
        ...(data.ingestionStatus !== undefined ? { ingestionStatus: data.ingestionStatus } : {}),
        ...(data.ingestionProgress !== undefined ? { ingestionProgress: data.ingestionProgress } : {}),
    };

    const row = {
        module_id: data.moduleId,
        content: data.content || 'Syllabus content',
        analyzed: data.analyzed ?? false,
        extracted_topics: data.extractedTopics ?? [],
        metadata,
    };

    if (data.id || data._id) {
        row.id = data.id || data._id;
    }

    return row;
}

function formatAiPlanningSession(row) {
    const doc = formatDoc(row);
    if (!doc.logs) doc.logs = [];
    if (!doc.parameters) doc.parameters = {};
    if (!doc.assignedGroups) doc.assignedGroups = [];
    if (!doc.allowedDurations) doc.allowedDurations = [];
    if (!doc.validatedSessions) doc.validatedSessions = [];
    return doc;
}

function aiPlanningSessionToDb(data) {
    return {
        module_id: data.moduleId,
        total_hours: data.totalHours,
        session_duration: data.sessionDuration ?? 0,
        generated_plan: data.generatedPlan ?? null,
        status: data.status ?? 'pending',
        created_by: data.createdBy ?? null,
        assigned_groups: data.assignedGroups ?? [],
        parameters: data.parameters ?? {},
        logs: data.logs ?? [],
        error_message: data.errorMessage ?? null,
        allowed_durations: data.allowedDurations ?? [],
        validated_sessions: data.validatedSessions ?? [],
        ...(data.id || data._id ? { id: data.id || data._id } : {}),
    };
}

function seancePlanToDb(data) {
    return {
        module_id: data.moduleId,
        group_id: data.groupId,
        title: data.title,
        duration: data.duration,
        seance_number: data.seanceNumber ?? null,
        objectives: data.objectives ?? [],
        activities: data.activities ?? [],
        resources: data.resources ?? [],
        learning_outcomes: data.learningOutcomes ?? [],
        ai_generated: data.aiGenerated ?? false,
        ai_confidence: data.aiConfidence ?? null,
        date: data.date ?? null,
        validated: data.validated ?? false,
        ...(data.id || data._id ? { id: data.id || data._id } : {}),
    };
}

function formatSeancePlan(row) {
    return formatDoc(row);
}

function throwIfError(error, message) {
    if (error) {
        const err = new Error(message || error.message);
        err.details = error;
        throw err;
    }
}

module.exports = {
    snakeToCamel,
    camelToSnake,
    toCamelCaseKeys,
    toSnakeCaseKeys,
    formatDoc,
    formatDocs,
    omitPassword,
    toDbRow,
    applyPopulate,
    formatModuleContent,
    moduleContentToDb,
    formatAiPlanningSession,
    aiPlanningSessionToDb,
    seancePlanToDb,
    formatSeancePlan,
    throwIfError,
};
