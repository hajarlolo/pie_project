const { assertSupabaseAdmin } = require('./supabaseAdmin');
const { BUCKETS } = require('./storageUpload');

const BUCKET_CONFIG = [
    { name: BUCKETS.AVATARS, public: true, fileSizeLimit: 5 * 1024 * 1024 },
    { name: BUCKETS.COURSE_FILES, public: true, fileSizeLimit: 20 * 1024 * 1024 },
    { name: BUCKETS.HOMEWORKS, public: true, fileSizeLimit: 20 * 1024 * 1024 },
    { name: BUCKETS.RESOURCES, public: true, fileSizeLimit: 20 * 1024 * 1024 },
];

const REQUIRED_BUCKET_NAMES = BUCKET_CONFIG.map((b) => b.name);

async function ensureStorageBuckets() {
    if (!process.env.SUPABASE_URL) {
        console.warn('[storage] Skipping bucket setup: SUPABASE_URL must be set.');
        return { ok: false, reason: 'missing_env' };
    }

    let supabase;
    try {
        supabase = assertSupabaseAdmin();
    } catch (e) {
        console.warn('[storage]', e.message);
        console.warn('[storage] Required public buckets:', REQUIRED_BUCKET_NAMES.join(', '));
        return { ok: false, reason: 'no_service_role' };
    }

    const { data: existing, error: listError } = await supabase.storage.listBuckets();

    if (listError) {
        console.warn('[storage] Could not list buckets:', listError.message);
        console.warn(
            '[storage] Create these public buckets in Supabase Dashboard → Storage:',
            REQUIRED_BUCKET_NAMES.join(', ')
        );
        return { ok: false, reason: 'list_failed', error: listError.message };
    }

    const existingNames = new Set((existing || []).map((b) => b.name));
    const created = [];

    for (const config of BUCKET_CONFIG) {
        if (existingNames.has(config.name)) continue;

        const { error } = await supabase.storage.createBucket(config.name, {
            public: config.public,
            fileSizeLimit: config.fileSizeLimit,
        });

        if (error) {
            const alreadyExists = /already exists|duplicate/i.test(error.message || '');
            if (alreadyExists) continue;

            const msg = error.message || '';
            if (/row-level security|rls/i.test(msg)) {
                console.warn(
                    `[storage] Cannot auto-create "${config.name}": SUPABASE_KEY must be the service_role secret (Dashboard → Settings → API),`,
                    'or create the bucket manually: Storage → New bucket → name',
                    `"${config.name}" → Public bucket ON.`
                );
            } else {
                console.warn(`[storage] Failed to create bucket "${config.name}":`, msg);
            }
            continue;
        }

        console.log(`[storage] Created bucket "${config.name}" (public)`);
        created.push(config.name);
        existingNames.add(config.name);
    }

    const missing = REQUIRED_BUCKET_NAMES.filter((name) => !existingNames.has(name));
    if (missing.length > 0) {
        console.warn('[storage] Missing buckets on this project — create in Dashboard → Storage:', missing.join(', '));
        return { ok: false, reason: 'missing_buckets', missing };
    }

    console.log('[storage] All buckets present:', REQUIRED_BUCKET_NAMES.join(', '));
    return { ok: true, created };
}

module.exports = { ensureStorageBuckets, REQUIRED_BUCKET_NAMES };
