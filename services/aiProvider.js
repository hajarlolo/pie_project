// aiProvider.js
const deepseekKey = process.env.API_KEY || null;
const openRouterKey = process.env.OPENROUTER_API_KEY || null;
const secondApiKey = process.env.SECOND_API_KEY || null;
const geminiKey = process.env.GEMINI_API_KEY || null;

if (!deepseekKey && !openRouterKey && !secondApiKey && !geminiKey) {
    console.warn('No AI API key configured. Set API_KEY (DeepSeek), OPENROUTER_API_KEY, SECOND_API_KEY, or GEMINI_API_KEY in your .env file.');
}

/**
 * Reusable helper to call standard LLM APIs
 * Order: DeepSeek -> OpenRouter -> Gemini
 */
async function callLLM(prompt, responseMimeType = 'application/json', temperature = 0.2, useSecondaryKey = false, maxTokens = 8192) {
    let errors = [];

    // If useSecondaryKey is requested, bypass default provider chain and use SECOND_API_KEY
    if (useSecondaryKey) {
        if (secondApiKey) {
            try {
                console.log('>>> [aiProvider] Trying OpenRouter with SECOND_API_KEY...');
                const url = 'https://openrouter.ai/api/v1/chat/completions';
                const body = {
                    model: process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash',
                    messages: [{ role: 'user', content: prompt }],
                    temperature: temperature,
                    max_tokens: maxTokens,
                    response_format: responseMimeType === 'application/json' ? { type: 'json_object' } : undefined
                };

                const res = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${secondApiKey}`,
                        'HTTP-Referer': 'http://localhost:5000',
                        'X-Title': 'Tadris Plus'
                    },
                    body: JSON.stringify(body)
                });

                if (res.ok) {
                    const json = await res.json();
                    const text = json.choices && json.choices[0] && json.choices[0].message
                        ? json.choices[0].message.content || ''
                        : '';
                    if (text) return text;
                } else {
                    const errText = await res.text();
                    errors.push(`OpenRouter second key error: ${res.status} ${errText}`);
                }
            } catch (err) {
                errors.push(`OpenRouter second key exception: ${err.message}`);
            }
        } else {
            errors.push('SECOND_API_KEY is not configured in .env file');
        }

        throw new Error(`AI Provider with SECOND_API_KEY failed. Errors: ${errors.join(' | ')}`);
    }

    // 1. Try DeepSeek
    if (deepseekKey) {
        try {
            console.log('>>> [aiProvider] Trying DeepSeek...');
            const url = 'https://api.deepseek.com/chat/completions';
            const body = {
                model: 'deepseek-chat',
                messages: [{ role: 'user', content: prompt }],
                temperature: temperature,
                response_format: responseMimeType === 'application/json' ? { type: 'json_object' } : undefined
            };

            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${deepseekKey}`
                },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                const json = await res.json();
                const text = json.choices && json.choices[0] && json.choices[0].message
                    ? json.choices[0].message.content || ''
                    : '';
                if (text) return text;
            } else {
                const errText = await res.text();
                errors.push(`DeepSeek error: ${res.status} ${errText}`);
            }
        } catch (err) {
            errors.push(`DeepSeek exception: ${err.message}`);
        }
    }

    // 2. Try OpenRouter (Default Key)
    if (openRouterKey) {
        try {
            console.log('>>> [aiProvider] Trying OpenRouter with default key...');
            const url = 'https://openrouter.ai/api/v1/chat/completions';
            const body = {
                model: process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash',
                messages: [{ role: 'user', content: prompt }],
                temperature: temperature,
                max_tokens: maxTokens,
                response_format: responseMimeType === 'application/json' ? { type: 'json_object' } : undefined
            };

            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${openRouterKey}`,
                    'HTTP-Referer': 'http://localhost:5000',
                    'X-Title': 'Tadris Plus'
                },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                const json = await res.json();
                const text = json.choices && json.choices[0] && json.choices[0].message
                    ? json.choices[0].message.content || ''
                    : '';
                if (text) return text;
            } else {
                const errText = await res.text();
                errors.push(`OpenRouter error: ${res.status} ${errText}`);
            }
        } catch (err) {
            errors.push(`OpenRouter exception: ${err.message}`);
        }
    }

    // 3. Try Gemini API directly
    if (geminiKey) {
        try {
            console.log('>>> [aiProvider] Trying Gemini Direct API...');
            const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
            const body = {
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: temperature,
                    maxOutputTokens: 8192,
                    responseMimeType: responseMimeType
                }
            };

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                const json = await res.json();
                const text = json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts
                    ? json.candidates[0].content.parts.map((part) => part.text || '').join('')
                    : '';
                if (text) return text;
            } else {
                const errText = await res.text();
                errors.push(`Gemini error: ${res.status} ${errText}`);
            }
        } catch (err) {
            errors.push(`Gemini exception: ${err.message}`);
        }
    }

    throw new Error(`AI Provider failed. Errors: ${errors.join(' | ')}`);
}

module.exports = {
    callLLM,
    hasConfiguredKey: !!(deepseekKey || openRouterKey || secondApiKey || geminiKey)
};
