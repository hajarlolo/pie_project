const supabase = require('../utils/supabase');
const {
    formatModuleContent,
    moduleContentToDb,
    formatAiPlanningSession,
    aiPlanningSessionToDb,
    seancePlanToDb,
    formatSeancePlan,
    throwIfError,
} = require('../utils/dbMapper');
const { splitIntoChunks } = require('./chunkingService');
const { PDFParse } = require('pdf-parse');
const { callLLM } = require('./aiProvider');

function tryParseJSON(text) {
    if (!text || typeof text !== 'string') return null;

    let cleaned = text.trim();
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) cleaned = fenceMatch[1].trim();

    try {
        return JSON.parse(cleaned);
    } catch (e) {
        const objStart = cleaned.indexOf('{');
        const objEnd = cleaned.lastIndexOf('}');
        if (objStart !== -1 && objEnd > objStart) {
            try {
                return JSON.parse(cleaned.slice(objStart, objEnd + 1));
            } catch (e2) {
                // continue
            }
        }
        const arrStart = cleaned.indexOf('[');
        const arrEnd = cleaned.lastIndexOf(']');
        if (arrStart !== -1 && arrEnd > arrStart) {
            try {
                return JSON.parse(cleaned.slice(arrStart, arrEnd + 1));
            } catch (e3) {
                return null;
            }
        }
        return null;
    }
}

function extractSessionsArray(parsed) {
    if (!parsed) return null;
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed.sessions)) return parsed.sessions;
    if (Array.isArray(parsed.seances)) return parsed.seances;
    if (parsed.plan && Array.isArray(parsed.plan.sessions)) return parsed.plan.sessions;
    if (parsed.data && Array.isArray(parsed.data.sessions)) return parsed.data.sessions;
    return null;
}

function normalizeTopicIds(ids, validTitles) {
    if (!Array.isArray(ids)) return [];
    const validSet = new Set(validTitles);
    return ids
        .map((id) => {
            const str = String(id || '').trim();
            if (!str) return null;
            if (validSet.has(str)) return str;
            const lower = str.toLowerCase();
            const match = validTitles.find((t) => t.toLowerCase() === lower);
            return match || str;
        })
        .filter(Boolean);
}

function normalizeSkeletonSessions(sessions, topics) {
    const topicTitles = (topics || []).map((t) => t.title).filter(Boolean);
    return sessions.map((s, idx) => {
        const duration = typeof s.duration === 'number' ? s.duration : parseFloat(s.duration);
        return {
            seanceNumber: typeof s.seanceNumber === 'number' ? s.seanceNumber : idx + 1,
            title: (s.title && String(s.title).trim()) || `Session ${idx + 1}`,
            duration: Number.isFinite(duration) && duration > 0 ? duration : 2,
            topicIds: normalizeTopicIds(
                s.topicIds || s.topics || s.topicTitles || s.assignedTopics || [],
                topicTitles
            ),
            hasContent: false,
            objectives: [],
            concepts: [],
            activities: [],
            resources: [],
        };
    });
}

function buildFallbackSkeletonPlan(topics, totalHours, allowedDurations) {
    const durations = (allowedDurations && allowedDurations.length)
        ? [...allowedDurations].sort((a, b) => b - a)
        : [2, 4];
    const minDuration = Math.min(...durations);
    const sessions = [];
    let remaining = Number(totalHours) || 0;
    let seanceNumber = 1;
    let topicIdx = 0;

    const pickDuration = (left) => {
        for (const d of durations) {
            if (d <= left + 0.001) return d;
        }
        return minDuration;
    };

    while (remaining >= minDuration - 0.001 && topicIdx < topics.length) {
        const duration = pickDuration(remaining);
        const topicIds = [];
        const first = topics[topicIdx];
        if (first?.title) topicIds.push(first.title);
        topicIdx += 1;
        if (topicIdx < topics.length && duration >= 4) {
            const second = topics[topicIdx];
            if (second?.title) topicIds.push(second.title);
            topicIdx += 1;
        }

        sessions.push({
            seanceNumber,
            title: topicIds.join(' — ') || `Session ${seanceNumber}`,
            duration,
            topicIds,
            hasContent: false,
            objectives: [],
            concepts: [],
            activities: [],
            resources: [],
        });
        seanceNumber += 1;
        remaining -= duration;
    }

    while (remaining >= minDuration - 0.001) {
        const duration = pickDuration(remaining);
        sessions.push({
            seanceNumber,
            title: `Review & practice ${seanceNumber}`,
            duration,
            topicIds: [],
            hasContent: false,
            objectives: [],
            concepts: [],
            activities: [],
            resources: [],
        });
        seanceNumber += 1;
        remaining -= duration;
    }

    return {
        sessions,
        summary: 'Skeleton generated locally (AI response could not be parsed).',
    };
}

async function findModuleContent(moduleId) {
    const { data, error } = await supabase
        .from('module_contents')
        .select('*')
        .eq('module_id', moduleId)
        .maybeSingle();

    throwIfError(error, 'Failed to fetch module content');
    return data ? formatModuleContent(data) : null;
}

async function saveModuleContent(doc) {
    const row = moduleContentToDb(doc);
    const id = row.id;

    if (id) {
        delete row.id;
        const { data, error } = await supabase
            .from('module_contents')
            .update(row)
            .eq('id', id)
            .select()
            .single();
        throwIfError(error, 'Failed to update module content');
        return formatModuleContent(data);
    }

    const { data: existing } = await supabase
        .from('module_contents')
        .select('id')
        .eq('module_id', doc.moduleId)
        .maybeSingle();

    if (existing) {
        const { data, error } = await supabase
            .from('module_contents')
            .update(row)
            .eq('id', existing.id)
            .select()
            .single();
        throwIfError(error, 'Failed to update module content');
        return formatModuleContent(data);
    }

    const { data, error } = await supabase
        .from('module_contents')
        .insert([row])
        .select()
        .single();

    throwIfError(error, 'Failed to create module content');
    return formatModuleContent(data);
}

async function findAiPlanningSession(sessionId) {
    const { data, error } = await supabase
        .from('ai_planning_sessions')
        .select('*')
        .eq('id', sessionId)
        .single();

    throwIfError(error, 'Failed to fetch planning session');
    return formatAiPlanningSession(data);
}

async function saveAiPlanningSession(doc) {
    const row = aiPlanningSessionToDb(doc);
    const id = row.id;

    if (id) {
        delete row.id;
        const { data, error } = await supabase
            .from('ai_planning_sessions')
            .update(row)
            .eq('id', id)
            .select()
            .single();
        throwIfError(error, 'Failed to update planning session');
        return formatAiPlanningSession(data);
    }

    const { data, error } = await supabase
        .from('ai_planning_sessions')
        .insert([row])
        .select()
        .single();

    throwIfError(error, 'Failed to create planning session');
    return formatAiPlanningSession(data);
}

async function extractCurriculumStructure({ moduleId, moduleContent, fileData, fileMimeType }) {
    let rawText = moduleContent || '';

    let mc = await findModuleContent(moduleId);
    if (!mc) {
        mc = { moduleId, content: 'Syllabus content' };
    }

    mc.ingestionStatus = 'extracting';
    mc.ingestionProgress = 10;
    mc = await saveModuleContent(mc);

    if (fileData) {
        const buffer = Buffer.from(fileData, 'base64');
        if (fileMimeType === 'application/pdf') {
            try {
                const parser = new PDFParse({ data: buffer });
                const result = await parser.getText();
                rawText = result.text || '';
            } catch (err) {
                console.error("pdf-parse extraction failed:", err);
                throw new Error("Failed to extract text from PDF document.");
            }
        } else {
            try {
                rawText = buffer.toString('utf-8');
            } catch (e) {
                rawText = '';
            }
        }
    }

    if (!rawText.trim()) {
        throw new Error('No extractable text found in raw content or uploaded file.');
    }

    mc.rawText = rawText;
    mc.ingestionStatus = 'chunking';
    mc.ingestionProgress = 20;
    mc = await saveModuleContent(mc);

    const chunkLimit = 5000;
    const chunkList = splitIntoChunks(rawText, chunkLimit);

    mc.chunks = chunkList.map((c) => ({
        chunkNumber: c.chunkNumber,
        content: c.content,
        analyzed: false,
        extractedTopics: [],
    }));
    mc.ingestionStatus = 'analyzing';
    mc.ingestionProgress = 30;
    mc = await saveModuleContent(mc);

    const totalChunks = mc.chunks.length;
    for (let i = 0; i < totalChunks; i++) {
        const chunk = mc.chunks[i];

        const chunkPrompt = `You are a curriculum design expert. Analyze the following portion of a curriculum/syllabus and extract a list of topics covered.
        
CRITICAL REQUIREMENTS:
1. Provide a clear "title" for each topic.
2. Provide a brief "summary" of what is covered in this topic.
3. Provide an "estimatedHours" matching its complexity (e.g. 2, 4, or 6 hours).
4. Provide a "difficulty" on a scale from 1 (fundamental) to 5 (expert).
5. Identify any "prerequisites", which must be the titles of other topics in this list or previous topics that should be covered beforehand.

Return ONLY a valid JSON object matching the following structure:
{
  "topics": [
    {
      "title": string,
      "summary": string,
      "estimatedHours": number,
      "difficulty": number,
      "prerequisites": [string]
    }
  ]
}

Curriculum Chunk ${chunk.chunkNumber}/${totalChunks}:
${chunk.content}`;

        try {
            const responseText = await callLLM(chunkPrompt, 'application/json', 0.2);
            const parsed = tryParseJSON(responseText);
            if (parsed && Array.isArray(parsed.topics)) {
                chunk.extractedTopics = parsed.topics;
            }
            chunk.analyzed = true;
        } catch (err) {
            console.error(`Error analyzing chunk ${chunk.chunkNumber}:`, err);
            chunk.analyzed = true;
            chunk.extractedTopics = [];
        }

        const analyzeProgress = Math.round(30 + ((i + 1) / totalChunks) * 50);
        mc.ingestionProgress = analyzeProgress;
        mc = await saveModuleContent(mc);
    }

    mc.ingestionStatus = 'consolidating';
    mc.ingestionProgress = 85;
    mc = await saveModuleContent(mc);

    let allRawTopics = [];
    mc.chunks.forEach((c) => {
        if (Array.isArray(c.extractedTopics)) {
            allRawTopics.push(...c.extractedTopics);
        }
    });

    const consolidationPrompt = `You are a master curriculum planner. Consolidate the following list of raw topics gathered from multiple chunks of a syllabus.
    
CRITICAL TASKS:
1. Deduplicate identical or highly similar topics.
2. Merge overlapping concepts into a singular logical topic.
3. Maintain realistic estimatedHours (ensure each topic estimates between 1-10 hours).
4. Standardize difficulty scores (1 to 5).
5. Cross-reference prerequisites. Prerequisite entries must refer exactly to titles of other topics in the consolidated list.
6. Order the topics logically: fundamental/theory topics should precede advanced/applied ones.

Return ONLY a valid JSON object with the final consolidated curriculum:
{
  "moduleTitle": string,
  "topics": [
    {
      "title": string,
      "summary": string,
      "estimatedHours": number,
      "difficulty": number,
      "prerequisites": [string]
    }
  ]
}

Raw extracted topics list:
${JSON.stringify(allRawTopics, null, 2)}`;

    try {
        const responseText = await callLLM(consolidationPrompt, 'application/json', 0.2);
        const consolidated = tryParseJSON(responseText);

        if (consolidated && Array.isArray(consolidated.topics)) {
            mc.extractedTopics = consolidated.topics.map((t) => ({
                title: t.title || 'Untitled Topic',
                summary: t.summary || '',
                estimatedHours: typeof t.estimatedHours === 'number' ? t.estimatedHours : 2,
                difficulty: typeof t.difficulty === 'number' ? t.difficulty : 1,
                prerequisites: Array.isArray(t.prerequisites) ? t.prerequisites : [],
            }));

            mc.metadata = {
                ...(mc.metadata || {}),
                moduleTitle: consolidated.moduleTitle || 'Module Syllabus',
                originalTopicsCount: allRawTopics.length,
                consolidatedTopicsCount: consolidated.topics.length,
            };
        } else {
            throw new Error('LLM did not return standard consolidated topics object structure.');
        }
    } catch (err) {
        console.error("Consolidation step failed:", err);
        const uniqueTopics = [];
        const seenTitles = new Set();
        allRawTopics.forEach((t) => {
            const cleanTitle = (t.title || '').trim().toLowerCase();
            if (cleanTitle && !seenTitles.has(cleanTitle)) {
                seenTitles.add(cleanTitle);
                uniqueTopics.push({
                    title: t.title,
                    summary: t.summary || '',
                    estimatedHours: typeof t.estimatedHours === 'number' ? t.estimatedHours : 2,
                    difficulty: typeof t.difficulty === 'number' ? t.difficulty : 1,
                    prerequisites: Array.isArray(t.prerequisites) ? t.prerequisites : [],
                });
            }
        });
        mc.extractedTopics = uniqueTopics;
    }

    mc.analyzed = true;
    mc.ingestionStatus = 'completed';
    mc.ingestionProgress = 100;
    mc = await saveModuleContent(mc);

    return mc;
}

async function generatePlanning({ moduleId, totalHours, sessionDuration, allowedDurations = [], createdBy, assignedGroups = [] }) {
    const hours = parseFloat(totalHours);
    const durations = (allowedDurations && allowedDurations.length)
        ? allowedDurations.map((d) => parseFloat(d)).filter((d) => Number.isFinite(d) && d > 0)
        : [2, 4];
    const defaultDuration = sessionDuration || durations[0] || 2;

    let session = {
        moduleId: moduleId || null,
        totalHours: hours,
        sessionDuration: defaultDuration,
        allowedDurations: durations,
        createdBy: createdBy || null,
        assignedGroups,
        parameters: { totalHours: hours, sessionDuration: defaultDuration, allowedDurations: durations },
        status: 'pending',
        logs: [],
    };

    session = await saveAiPlanningSession(session);

    try {
        if (!Number.isFinite(hours) || hours <= 0) {
            throw new Error('totalHours must be a positive number');
        }

        const mc = await findModuleContent(moduleId);
        if (!mc || !mc.analyzed || !mc.extractedTopics || mc.extractedTopics.length === 0) {
            throw new Error('Curriculum must be structured in database before generating the session plan');
        }

        const structuredData = {
            moduleTitle: (mc.metadata && mc.metadata.moduleTitle) || 'Module Plan',
            topics: mc.extractedTopics,
        };

        const durationList = durations.join(', ');
        const plannerPrompt = `You are a curriculum design expert. Analyze the structured curriculum data below and distribute exactly ${hours} hours into pedagogical sessions.

CRITICAL REQUIREMENTS:
1. Every session duration MUST be one of: [${durationList}].
2. The sum of all session durations MUST equal exactly ${hours} hours.
3. Order topics from fundamental to advanced using prerequisites.
4. Return SKELETONS ONLY: seanceNumber, title, duration, topicIds (exact topic titles from the curriculum).
5. Do NOT include objectives, activities, resources, or markdown.

Return ONLY valid JSON (no code fences) in this exact shape:
{"sessions":[{"seanceNumber":1,"title":"...","duration":2,"topicIds":["Exact Topic Title"]}],"summary":"..."}

Structured Curriculum Data:
${JSON.stringify(structuredData, null, 2)}`;

        let plan = null;
        let usedFallback = false;

        try {
            const responseText = await callLLM(plannerPrompt, 'application/json', 0.2, false, 8192);
            const parsed = tryParseJSON(responseText);
            const rawSessions = extractSessionsArray(parsed);

            if (rawSessions && rawSessions.length > 0) {
                plan = {
                    sessions: normalizeSkeletonSessions(rawSessions, structuredData.topics),
                    summary: (parsed && parsed.summary) || 'AI-generated session skeleton',
                };
            } else {
                console.warn(
                    '[generatePlanning] Unparsable AI skeleton, using fallback. Preview:',
                    String(responseText).slice(0, 400)
                );
            }
        } catch (llmErr) {
            console.warn('[generatePlanning] LLM call failed, using fallback:', llmErr.message);
        }

        if (!plan || !plan.sessions?.length) {
            plan = buildFallbackSkeletonPlan(structuredData.topics, hours, durations);
            usedFallback = true;
        }

        session.generatedPlan = plan;
        session.status = 'completed';
        session.logs = [
            ...(session.logs || []),
            {
                message: usedFallback
                    ? 'Session skeletons generated (local fallback — AI output was not usable)'
                    : 'Session skeletons generated successfully',
                level: usedFallback ? 'warning' : 'info',
            },
        ];
        session = await saveAiPlanningSession(session);

        return session;
    } catch (error) {
        console.error('Error generating planning skeletons:', error);
        session.status = 'failed';
        session.errorMessage = error.message || String(error);
        session.logs = [...(session.logs || []), { message: session.errorMessage, level: 'error' }];
        session = await saveAiPlanningSession(session);
        throw error;
    }
}

async function generateSingleSessionContent({ sessionId, seanceNumber }) {
    const session = await findAiPlanningSession(sessionId);
    if (!session) {
        throw new Error('Planning session not found');
    }

    const targetNumber = parseInt(seanceNumber, 10);
    const sessionsList = session.generatedPlan && session.generatedPlan.sessions ? session.generatedPlan.sessions : [];
    const targetIdx = sessionsList.findIndex((s) => s.seanceNumber === targetNumber);
    if (targetIdx === -1) {
        throw new Error(`Session number ${seanceNumber} not found in the plan`);
    }

    const skeletonSeance = sessionsList[targetIdx];

    const mc = await findModuleContent(session.moduleId);
    const moduleTopics = mc ? mc.extractedTopics : [];

    const assignedTopicsMetadata = moduleTopics.filter((t) =>
        (skeletonSeance.topicIds || []).includes(t.title)
    );

    const detailedPrompt = `You are a curriculum developer. Generate premium detailed session contents for ONE SPECIFIC SESSION in our syllabus.
    
CONTEXT:
- Module: ${(mc?.metadata?.moduleTitle) || 'Module Plan'}
- Session Title: ${skeletonSeance.title}
- Duration: ${skeletonSeance.duration} Hours
- Assigned Topics: ${JSON.stringify(assignedTopicsMetadata, null, 2)}

TASK:
Generate full detailed content specifically for this session:
1. Learning Objectives (array of targeted strings).
2. Core Concepts Covered (array of strings).
3. Practical Activities: breakdown of sequential learning activities matching the total duration.
4. Reference Resources (array of strings).

Return ONLY a valid JSON object matching the schema below:
{
  "objectives": [string],
  "concepts": [string],
  "activities": [
    {
      "type": "lecture|exercise|discussion|assessment|project|other",
      "description": string,
      "duration": number (sum of activity durations must equal ${skeletonSeance.duration} hours)
    }
  ],
  "resources": [string]
}

Ensure activities sum up exactly to ${skeletonSeance.duration} hours. Do not reference outside topics. Keep it highly pedagogical.`;

    try {
        const responseText = await callLLM(detailedPrompt, 'application/json', 0.2);
        const details = tryParseJSON(responseText);

        if (!details) {
            throw new Error("Failed to parse detailed AI content response.");
        }

        sessionsList[targetIdx] = {
            ...skeletonSeance,
            objectives: Array.isArray(details.objectives) ? details.objectives : [],
            concepts: Array.isArray(details.concepts) ? details.concepts : [],
            activities: Array.isArray(details.activities) ? details.activities : [],
            resources: Array.isArray(details.resources) ? details.resources : [],
            hasContent: true,
        };

        session.generatedPlan = { ...session.generatedPlan, sessions: sessionsList };
        await saveAiPlanningSession(session);

        return sessionsList[targetIdx];
    } catch (err) {
        console.error(`Error generating detailed content for session ${seanceNumber}:`, err);
        throw err;
    }
}

module.exports = {
    extractCurriculumStructure,
    generatePlanning,
    generateSingleSessionContent,
    findModuleContent,
    saveModuleContent,
    findAiPlanningSession,
    saveAiPlanningSession,
    formatSeancePlan,
    seancePlanToDb,
};
