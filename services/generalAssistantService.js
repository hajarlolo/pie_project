// generalAssistantService.js
const { callLLM } = require('./aiProvider');

/**
 * Ask general educational assistant
 */
async function askGeneralAssistant(question) {
    if (!question || !question.trim()) {
        throw new Error('question is required');
    }

    const prompt = `You are an educational AI assistant.
Help students and teachers with:
- explanations
- study guidance
- academic questions
- productivity questions
- technology questions

Provide clear and practical answers.

Question:
${question}`;

    const answer = await callLLM(prompt, 'text', 0.5);
    return { answer };
}

module.exports = {
    askGeneralAssistant
};
