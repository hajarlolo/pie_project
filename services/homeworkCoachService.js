const path = require('path');
const { PDFParse } = require('pdf-parse');
const supabase = require('../utils/supabase');
const { formatDoc, throwIfError } = require('../utils/dbMapper');
const { callLLM } = require('./aiProvider');

function extensionFromUrl(fileUrl) {
    try {
        const pathname = new URL(fileUrl).pathname;
        return path.extname(pathname).toLowerCase();
    } catch {
        return path.extname(fileUrl).toLowerCase();
    }
}

async function extractTextFromBuffer(buffer, ext) {
    if (ext === '.pdf') {
        try {
            const parser = new PDFParse({ data: buffer });
            const result = await parser.getText();
            return result.text || '';
        } catch (err) {
            console.error('pdf-parse extraction failed in coach service:', err);
            return '';
        }
    }

    try {
        return buffer.toString('utf-8');
    } catch (err) {
        console.error('Text file read failed in coach service:', err);
        return '';
    }
}

async function extractTextFromFile(filePathOrUrl) {
    if (!filePathOrUrl) return '';

    if (!/^https?:\/\//i.test(filePathOrUrl)) {
        console.warn(`Unsupported file reference (expected public URL): ${filePathOrUrl}`);
        return '';
    }

    try {
        const response = await fetch(filePathOrUrl);
        if (!response.ok) {
            console.warn(`Failed to fetch file: ${filePathOrUrl} (${response.status})`);
            return '';
        }

        const buffer = Buffer.from(await response.arrayBuffer());
        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        let ext = extensionFromUrl(filePathOrUrl);

        if (!ext && contentType.includes('pdf')) ext = '.pdf';
        if (!ext && contentType.startsWith('text/')) ext = '.txt';

        return extractTextFromBuffer(buffer, ext);
    } catch (err) {
        console.error('Remote file fetch failed in coach service:', err);
        return '';
    }
}

async function reviewHomework(homeworkId, studentFileUrl, studentComment = '') {
    if (!homeworkId) {
        throw new Error('homeworkId is required');
    }

    const { data: homeworkRow, error } = await supabase
        .from('homeworks')
        .select('*')
        .eq('id', homeworkId)
        .single();

    throwIfError(error, 'Homework not found');
    if (!homeworkRow) {
        throw new Error('Homework not found');
    }

    const homework = formatDoc(homeworkRow);

    const instructions = homework.instructions || '';
    const homeworkAttachmentText = await extractTextFromFile(homework.fileUrl);
    const studentSubmissionText = await extractTextFromFile(studentFileUrl);

    const prompt = `You are an academic homework coach.
Review the student's work.
Provide constructive educational feedback.
Do NOT assign grades.
Do NOT provide final answers.
Do NOT rewrite the student's work.
Focus on helping the student learn.

Homework Title: ${homework.title}
Homework Instructions:
${instructions}
${homeworkAttachmentText ? `\nHomework Attachment Content:\n${homeworkAttachmentText}` : ''}

Student's Submitted Work:
${studentSubmissionText || '(Empty attachment)'}
${studentComment ? `\nStudent's Note/Comment: ${studentComment}` : ''}

You MUST return ONLY a valid JSON object matching this structure:
{
  "strengths": [string],
  "missingConcepts": [string],
  "clarificationNeeded": [string],
  "recommendations": [string]
}`;

    const text = await callLLM(prompt, 'application/json', 0.2);

    try {
        return JSON.parse(text);
    } catch (e) {
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
            return JSON.parse(match[0]);
        }
        throw new Error('AI did not return valid JSON feedback structure');
    }
}

module.exports = {
    reviewHomework,
    extractTextFromFile,
};
