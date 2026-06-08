const { createClient } = require('@supabase/supabase-js');
const WebSocket = require('ws');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.warn('SUPABASE_URL and SUPABASE_KEY must be set in environment variables');
} else if (
    process.env.SUPABASE_KEY?.includes('publishable')
    || process.env.SUPABASE_KEY?.includes('anon')
) {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        console.warn(
            '[supabase] SUPABASE_KEY is a publishable/anon key. Set SUPABASE_SERVICE_ROLE_KEY for Storage uploads.'
        );
    }
}

const supabase = createClient(
    supabaseUrl || '',
    supabaseKey || '',
    {
        realtime: {
            transport: WebSocket
        }
    }
);

module.exports = supabase;