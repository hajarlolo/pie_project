const { findModuleContent } = require('./generatePlanning');
const { callLLM } = require('./aiProvider');

function retrieveRelevantChunks(chunks, query, limit = 4) {
    if (!chunks || chunks.length === 0) return [];
    if (!query) return chunks.slice(0, limit);

    const terms = query
        .toLowerCase()
        .replace(/[^\w\s]/g, '')
        .split(/\s+/)
        .filter((t) => t.length > 2);

    if (terms.length === 0) return chunks.slice(0, limit);

    const scoredChunks = chunks.map((chunk) => {
        const text = (chunk.content || '').toLowerCase();
        let score = 0;

        terms.forEach((term) => {
            const regex = new RegExp(`\\b${term}\\b`, 'g');
            const matches = text.match(regex);
            if (matches) {
                score += matches.length;
            } else if (text.includes(term)) {
                score += 0.5;
            }
        });

        return { chunk, score };
    });

    scoredChunks.sort((a, b) => b.score - a.score);

    const relevant = scoredChunks
        .filter((item) => item.score > 0)
        .map((item) => item.chunk);

    if (relevant.length === 0) {
        return chunks.slice(0, limit);
    }

    return relevant.slice(0, limit);
}

async function askCourseTutor(moduleId, question) {
    if (!moduleId || !question) {
        throw new Error('moduleId and question are required');
    }

    const mc = await findModuleContent(moduleId);
    const chunks = mc ? mc.chunks || [] : [];

    const relevantChunks = retrieveRelevantChunks(chunks, question, 4);

    const contextContent = relevantChunks.map((c) => `[Chunk #${c.chunkNumber}]:\n${c.content}`).join('\n\n');

    const prompt = `You are an educational tutor.
Use the provided course material whenever possible.

If the answer is found in the course material:
- explain clearly
- reference the course concepts

If the answer is not present in the course material:
- answer using general educational knowledge
- clearly state that this explanation comes from general knowledge and not from the uploaded course.

Do not invent course content.

Course Material Context:
${contextContent || 'No course material has been uploaded yet for this module.'}

Student Question:
${question}`;

    const answer = await callLLM(prompt, 'text', 0.2);

    const sources = relevantChunks.map((c) => ({
        chunkNumber: c.chunkNumber,
        preview: c.content ? c.content.substring(0, 150) + '...' : '',
    }));

    return {
        answer,
        sources: contextContent ? sources : [],
    };
}

module.exports = {
    askCourseTutor,
    retrieveRelevantChunks,
};
