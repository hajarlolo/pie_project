const { extractCurriculumStructure, generatePlanning, generateSingleSessionContent, findModuleContent, saveModuleContent, findAiPlanningSession, saveAiPlanningSession, seancePlanToDb, formatSeancePlan } = require('../services/generatePlanning');
const supabase = require('../utils/supabase');
const { formatAiPlanningSession, formatDocs, throwIfError } = require('../utils/dbMapper');
const { callLLM } = require('../services/aiProvider');

exports.startIngestion = async (req, res) => {
    try {
        const { moduleId, moduleContent, fileData, fileMimeType } = req.body;
        if (!moduleId) {
            return res.status(400).json({ error: 'moduleId is required' });
        }

        extractCurriculumStructure({ moduleId, moduleContent, fileData, fileMimeType })
            .then(() => {
                console.log(`Ingestion completed successfully for module ${moduleId}`);
            })
            .catch(async (err) => {
                console.error(`Ingestion failed in background for module ${moduleId}:`, err);
                const mc = await findModuleContent(moduleId);
                if (mc) {
                    mc.ingestionStatus = 'failed';
                    await saveModuleContent(mc);
                }
            });

        res.status(202).json({ message: 'Ingestion and chunked analysis started successfully' });
    } catch (error) {
        console.error('Error starting ingestion:', error);
        res.status(500).json({ error: 'Failed to start syllabus ingestion' });
    }
};

exports.getIngestionStatus = async (req, res) => {
    try {
        const { moduleId } = req.params;
        const mc = await findModuleContent(moduleId);
        if (!mc) {
            return res.status(200).json({ status: 'idle', progress: 0, extractedTopics: [] });
        }

        res.status(200).json({
            status: mc.ingestionStatus || 'idle',
            progress: mc.ingestionProgress || 0,
            extractedTopics: mc.extractedTopics || [],
            metadata: mc.metadata || {},
        });
    } catch (error) {
        console.error('Error getting ingestion status:', error);
        res.status(500).json({ error: 'Failed to retrieve ingestion status' });
    }
};

exports.saveCurriculumStructure = async (req, res) => {
    try {
        const { moduleId } = req.params;
        const { topics } = req.body;

        if (!Array.isArray(topics)) {
            return res.status(400).json({ error: 'Topics must be an array' });
        }

        const mc = await findModuleContent(moduleId);
        if (!mc) {
            return res.status(404).json({ error: 'Module curriculum content not found' });
        }

        mc.extractedTopics = topics;
        const updated = await saveModuleContent(mc);

        res.status(200).json({ message: 'Curriculum structure saved successfully', topics: updated.extractedTopics });
    } catch (error) {
        console.error('Error saving curriculum structure:', error);
        res.status(500).json({ error: 'Failed to save curriculum structure' });
    }
};

exports.generateSkeletonPlan = async (req, res) => {
    try {
        const { moduleId, totalHours, sessionDuration, allowedDurations, createdBy, assignedGroups } = req.body;

        const session = await generatePlanning({
            moduleId,
            totalHours,
            sessionDuration,
            allowedDurations: allowedDurations || [],
            createdBy: createdBy || (req.user ? req.user._id : null),
            assignedGroups: assignedGroups || [],
        });

        res.status(200).json(session);
    } catch (error) {
        console.error('Error generating skeleton planning:', error);
        res.status(500).json({ error: error.message || 'Failed to generate skeleton planning' });
    }
};

exports.generateSingleSessionContent = async (req, res) => {
    try {
        const { sessionId, seanceNumber } = req.params;

        const detailedSeance = await generateSingleSessionContent({
            sessionId,
            seanceNumber,
        });

        res.status(200).json(detailedSeance);
    } catch (error) {
        console.error('Error in generateSingleSessionContent:', error);
        res.status(500).json({ error: error.message || 'Failed to generate detailed content for this session' });
    }
};

exports.createPlanning = async (req, res) => {
    try {
        const { moduleId, totalHours, sessionDuration, allowedDurations } = req.body;

        const session = await saveAiPlanningSession({
            moduleId,
            totalHours,
            sessionDuration,
            allowedDurations: allowedDurations || [],
            parameters: { totalHours, sessionDuration, allowedDurations },
        });

        res.status(201).json(session);
    } catch (error) {
        console.error('Error creating planning session:', error);
        res.status(500).json({ error: 'Failed to create planning session' });
    }
};

exports.generatePlanning = async (req, res) => {
    try {
        const { moduleId, totalHours, sessionDuration, allowedDurations, createdBy, assignedGroups } = req.body;

        const session = await generatePlanning({
            moduleId,
            totalHours,
            sessionDuration,
            allowedDurations,
            createdBy: createdBy || (req.user ? req.user._id : null),
            assignedGroups,
        });

        res.status(200).json(session);
    } catch (error) {
        console.error('Error generating planning:', error);
        res.status(500).json({ error: error.message || 'Failed to generate planning' });
    }
};

exports.regenerateSeance = async (req, res) => {
    try {
        const { seanceId } = req.params;
        const { seanceNumber } = req.body;

        const { data: seanceRow, error: seanceError } = await supabase
            .from('seance_plans')
            .select('*')
            .eq('id', seanceId)
            .single();

        if (seanceError || !seanceRow) return res.status(404).json({ error: 'Seance not found' });

        const seance = formatSeancePlan(seanceRow);

        const { data: latestSessionRow } = await supabase
            .from('ai_planning_sessions')
            .select('*')
            .eq('module_id', seance.moduleId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (!latestSessionRow) return res.status(404).json({ error: 'No planning session found for this module' });

        const latestSession = formatAiPlanningSession(latestSessionRow);

        const regenerated = await generatePlanning({
            moduleId: seance.moduleId,
            totalHours: latestSession.totalHours,
            sessionDuration: latestSession.sessionDuration,
            createdBy: latestSession.createdBy,
            assignedGroups: latestSession.assignedGroups,
        });

        const sessions = regenerated.generatedPlan && regenerated.generatedPlan.sessions ? regenerated.generatedPlan.sessions : [];
        const targetNumber = seanceNumber || seance.seanceNumber;
        const newSeanceData = sessions.find((s) => s.seanceNumber === targetNumber);
        if (!newSeanceData) return res.status(404).json({ error: 'Regenerated seance not found in AI output' });

        const updates = seancePlanToDb({
            ...seance,
            title: newSeanceData.title || seance.title,
            duration: newSeanceData.duration || seance.duration,
            objectives: newSeanceData.objectives || seance.objectives,
            activities: newSeanceData.activities || seance.activities,
            resources: newSeanceData.resources || seance.resources,
            aiGenerated: true,
            aiConfidence: newSeanceData.aiConfidence || seance.aiConfidence,
        });
        delete updates.id;

        const { data: updatedSeance, error } = await supabase
            .from('seance_plans')
            .update(updates)
            .eq('id', seanceId)
            .select()
            .single();

        throwIfError(error, 'Failed to update seance');
        res.status(200).json(formatSeancePlan(updatedSeance));
    } catch (error) {
        console.error('Error regenerating seance:', error);
        res.status(500).json({ error: 'Failed to regenerate seance' });
    }
};

exports.validatePlanning = async (req, res) => {
    try {
        const { sessionId } = req.params;

        const session = await findAiPlanningSession(sessionId);
        if (!session) return res.status(404).json({ error: 'Session not found' });

        if (session.generatedPlan && Array.isArray(session.generatedPlan.sessions)) {
            const groupId = (session.assignedGroups && session.assignedGroups[0]) || null;

            for (const s of session.generatedPlan.sessions) {
                if (!groupId) continue;

                const row = seancePlanToDb({
                    moduleId: session.moduleId,
                    groupId,
                    title: s.title,
                    duration: s.duration,
                    seanceNumber: s.seanceNumber,
                    objectives: s.objectives || [],
                    activities: s.activities || [],
                    resources: s.resources || [],
                    learningOutcomes: s.learningOutcomes || [],
                    aiGenerated: true,
                    aiConfidence: s.aiConfidence || null,
                });

                await supabase.from('seance_plans').insert([row]);
            }
        }

        session.status = 'validated';
        session.logs = [...(session.logs || []), { message: 'Session validated by teacher', level: 'info' }];
        const updated = await saveAiPlanningSession(session);

        res.status(200).json(updated);
    } catch (error) {
        console.error('Error validating planning:', error);
        res.status(500).json({ error: 'Failed to validate planning' });
    }
};

exports.listSessions = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('ai_planning_sessions')
            .select('id, module_id, total_hours, session_duration, status, created_by, assigned_groups, parameters, logs, error_message, allowed_durations, validated_sessions, created_at, updated_at')
            .order('created_at', { ascending: false })
            .limit(50);

        throwIfError(error, 'Failed to list planning sessions');
        res.status(200).json(formatDocs(data));
    } catch (error) {
        console.error('Error listing planning sessions:', error);
        res.status(500).json({ error: 'Failed to list planning sessions' });
    }
};

exports.getSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const session = await findAiPlanningSession(sessionId);
        if (!session) return res.status(404).json({ error: 'Session not found' });
        res.status(200).json(session);
    } catch (error) {
        console.error('Error getting planning session:', error);
        res.status(500).json({ error: 'Failed to get planning session' });
    }
};

exports.validateSeance = async (req, res) => {
    try {
        const { sessionId, seanceNumber } = req.params;
        const targetNumber = parseInt(seanceNumber, 10);

        let session = await findAiPlanningSession(sessionId);
        if (!session) return res.status(404).json({ error: 'Session not found' });

        const validatedSessions = [...(session.validatedSessions || [])];
        if (!validatedSessions.includes(targetNumber)) {
            validatedSessions.push(targetNumber);
            session = await saveAiPlanningSession({ ...session, validatedSessions });
        }

        res.status(200).json(session);
    } catch (error) {
        console.error('Error validating seance:', error);
        res.status(500).json({ error: 'Failed to validate seance' });
    }
};

exports.updateSeance = async (req, res) => {
    try {
        const { sessionId, seanceNumber } = req.params;
        const { title, duration, objectives, concepts, activities, resources } = req.body;
        const targetNumber = parseInt(seanceNumber, 10);

        const session = await findAiPlanningSession(sessionId);
        if (!session) return res.status(404).json({ error: 'Session not found' });

        const sessionsList = session.generatedPlan && session.generatedPlan.sessions ? session.generatedPlan.sessions : [];
        const idx = sessionsList.findIndex((s) => s.seanceNumber === targetNumber);
        if (idx === -1) {
            return res.status(404).json({ error: 'Seance not found in session' });
        }

        sessionsList[idx] = {
            ...sessionsList[idx],
            title: title !== undefined ? title : sessionsList[idx].title,
            duration: typeof duration === 'number' ? duration : sessionsList[idx].duration,
            objectives: Array.isArray(objectives) ? objectives : sessionsList[idx].objectives,
            concepts: Array.isArray(concepts) ? concepts : sessionsList[idx].concepts,
            activities: Array.isArray(activities) ? activities : sessionsList[idx].activities,
            resources: Array.isArray(resources) ? resources : sessionsList[idx].resources,
        };

        session.generatedPlan = { ...session.generatedPlan, sessions: sessionsList };
        await saveAiPlanningSession(session);

        res.status(200).json(sessionsList[idx]);
    } catch (error) {
        console.error('Error updating seance:', error);
        res.status(500).json({ error: 'Failed to update seance' });
    }
};

exports.redoSeance = async (req, res) => {
    try {
        const { sessionId, seanceNumber } = req.params;
        const { comment } = req.body;
        const targetNumber = parseInt(seanceNumber, 10);

        const session = await findAiPlanningSession(sessionId);
        if (!session) return res.status(404).json({ error: 'Planning session not found' });

        const sessionsList = session.generatedPlan && session.generatedPlan.sessions ? session.generatedPlan.sessions : [];
        const originalSeance = sessionsList.find((s) => s.seanceNumber === targetNumber);
        if (!originalSeance) return res.status(404).json({ error: 'Seance not found in planning session' });

        const prompt = `You are an educational planning assistant. We want to improve a specific session in our curriculum planning.
Here is the original session details:
${JSON.stringify(originalSeance, null, 2)}

The teacher requested the following improvements:
"${comment}"

Please regenerate this session incorporating the feedback. You MUST maintain the original session's duration (${originalSeance.duration} hours) and seanceNumber (${targetNumber}).
Return only a valid JSON object matching the single session schema:
{
  "seanceNumber": number,
  "title": string,
  "duration": number,
  "objectives": [string],
  "concepts": [string],
  "activities": [
    {
      "type": "lecture|exercise|discussion|assessment|project|other",
      "description": string,
      "duration": number
    }
  ],
  "resources": [string]
}`;

        const text = await callLLM(prompt, 'application/json', 0.3);

        let newSeance = null;
        try {
            newSeance = JSON.parse(text);
        } catch (e) {
            const match = text.match(/\{[\s\S]*\}/);
            if (match) newSeance = JSON.parse(match[0]);
        }

        if (!newSeance) {
            return res.status(500).json({ error: 'Failed to parse AI output' });
        }

        const idx = sessionsList.findIndex((s) => s.seanceNumber === targetNumber);
        if (idx !== -1) {
            sessionsList[idx] = {
                ...sessionsList[idx],
                ...newSeance,
                seanceNumber: targetNumber,
                duration: originalSeance.duration,
                hasContent: true,
            };
            session.generatedPlan = { ...session.generatedPlan, sessions: sessionsList };
            await saveAiPlanningSession(session);
        }

        res.status(200).json(sessionsList[idx]);
    } catch (error) {
        console.error('Error in redoSeance:', error);
        res.status(500).json({ error: 'Failed to redo seance' });
    }
};
