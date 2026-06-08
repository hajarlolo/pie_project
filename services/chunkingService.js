// chunkingService.js
/**
 * Splits text into logical chunks of target length, attempting to preserve paragraph boundaries.
 * 
 * @param {string} text The full raw curriculum text
 * @param {number} maxChars Maximum character length per chunk (default 5000)
 * @returns {Array<{ chunkNumber: number, content: string }>} Array of text chunks
 */
function splitIntoChunks(text, maxChars = 5000) {
    if (!text || typeof text !== 'string') return [];
    
    // Normalize line endings
    const normalizedText = text.replace(/\r\n/g, '\n');
    
    // Split by double newline to get paragraphs
    const paragraphs = normalizedText.split('\n\n');
    const chunks = [];
    let currentChunkContent = [];
    let currentChunkLength = 0;
    let chunkCounter = 1;

    for (let i = 0; i < paragraphs.length; i++) {
        const paragraph = paragraphs[i].trim();
        if (!paragraph) continue;

        // If a single paragraph exceeds the maximum limit, we must split it by lines or sentences
        if (paragraph.length > maxChars) {
            // First clear any accumulated chunk content
            if (currentChunkContent.length > 0) {
                chunks.push({
                    chunkNumber: chunkCounter++,
                    content: currentChunkContent.join('\n\n')
                });
                currentChunkContent = [];
                currentChunkLength = 0;
            }

            // Split the huge paragraph by individual lines
            const lines = paragraph.split('\n');
            let tempLineChunk = [];
            let tempLineLength = 0;

            for (const line of lines) {
                if (line.length > maxChars) {
                    // Absolute fallback: slice by character length chunks
                    let remainingText = line;
                    while (remainingText.length > 0) {
                        const slice = remainingText.substring(0, maxChars);
                        chunks.push({
                            chunkNumber: chunkCounter++,
                            content: slice
                        });
                        remainingText = remainingText.substring(maxChars);
                    }
                } else {
                    if (tempLineLength + line.length + 1 > maxChars) {
                        chunks.push({
                            chunkNumber: chunkCounter++,
                            content: tempLineChunk.join('\n')
                        });
                        tempLineChunk = [line];
                        tempLineLength = line.length;
                    } else {
                        tempLineChunk.push(line);
                        tempLineLength += line.length + 1;
                    }
                }
            }

            if (tempLineChunk.length > 0) {
                chunks.push({
                    chunkNumber: chunkCounter++,
                    content: tempLineChunk.join('\n')
                });
            }
            continue;
        }

        // Standard accumulation
        if (currentChunkLength + paragraph.length + 2 > maxChars) {
            chunks.push({
                chunkNumber: chunkCounter++,
                content: currentChunkContent.join('\n\n')
            });
            currentChunkContent = [paragraph];
            currentChunkLength = paragraph.length;
        } else {
            currentChunkContent.push(paragraph);
            currentChunkLength += paragraph.length + (currentChunkContent.length > 1 ? 2 : 0);
        }
    }

    // Flush any remaining accumulated paragraph chunks
    if (currentChunkContent.length > 0) {
        chunks.push({
            chunkNumber: chunkCounter++,
            content: currentChunkContent.join('\n\n')
        });
    }

    return chunks;
}

module.exports = {
    splitIntoChunks
};
