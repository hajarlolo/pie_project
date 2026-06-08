const { createClient } = require('@supabase/supabase-js');
const WebSocket = require('ws');

/**
 * Key used for server-side Storage (bypasses RLS). Never expose to the browser.
 * Prefer SUPABASE_SERVICE_ROLE_KEY; legacy SUPABASE_KEY only if it is not a publishable/anon key.
 */
function getStorageServiceKey() {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return process.env.SUPABASE_SERVICE_ROLE_KEY;
    }

    const key = process.env.SUPABASE_KEY || '';
    if (!key) return null;

    if (/publishable|anon/i.test(key)) {
        return null;
    }

    return key;
}

const supabaseUrl = process.env.SUPABASE_URL;
const storageServiceKey = getStorageServiceKey();

let supabaseAdmin = null;

if (supabaseUrl && storageServiceKey) {
    supabaseAdmin = createClient(supabaseUrl, storageServiceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { transport: WebSocket },
    });
}

function assertSupabaseAdmin() {
    if (supabaseAdmin) return supabaseAdmin;

    const err = new Error(
        'Storage is not configured for uploads. Add SUPABASE_SERVICE_ROLE_KEY to .env '
        + '(Supabase Dashboard → Project Settings → API → service_role secret). '
        + 'Do not use the publishable/anon key for server uploads.'
    );
    err.statusCode = 503;
    throw err;
}

module.exports = {
    supabaseAdmin,
    assertSupabaseAdmin,
    getStorageServiceKey,
};
