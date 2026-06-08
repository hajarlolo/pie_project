const path = require('path');
const crypto = require('crypto');
const { assertSupabaseAdmin } = require('./supabaseAdmin');

const BUCKETS = {
    AVATARS: 'avatars',
    COURSE_FILES: 'course-files',
    HOMEWORKS: 'homeworks',
    RESOURCES: 'resources',
};

function buildStoragePath(prefix, originalName) {
    const ext = path.extname(originalName || '').toLowerCase();
    const unique = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
    const folder = prefix ? `${String(prefix).replace(/^\/+|\/+$/g, '')}/` : '';
    return `${folder}${unique}${ext}`;
}

/**
 * Upload a multer memoryStorage file to Supabase Storage and return its public URL.
 * @param {Express.Multer.File} file - req.file from multer memoryStorage
 * @param {string} bucket - Supabase bucket name
 * @param {string} [pathPrefix] - optional folder prefix inside the bucket
 * @returns {Promise<string>} public URL
 */
async function uploadMulterFile(file, bucket, pathPrefix = '') {
    const supabase = assertSupabaseAdmin();

    if (!file || !file.buffer) {
        const err = new Error('No file buffer available for upload');
        err.statusCode = 400;
        throw err;
    }

    const storagePath = buildStoragePath(pathPrefix, file.originalname);
    const contentType = file.mimetype || 'application/octet-stream';

    const { error } = await supabase.storage
        .from(bucket)
        .upload(storagePath, file.buffer, {
            contentType,
            upsert: false,
        });

    if (error) {
        const msg = error.message || '';
        const isMissingBucket = /bucket not found/i.test(msg);
        const isRls = /row-level security|rls/i.test(msg);

        let message = msg || 'File upload failed';
        if (isRls) {
            message =
                'Storage upload blocked (RLS). Add SUPABASE_SERVICE_ROLE_KEY to .env '
                + '(service_role secret from Supabase Dashboard → Settings → API).';
        } else if (isMissingBucket) {
            message =
                `Storage bucket "${bucket}" was not found on project ${process.env.SUPABASE_URL}. `
                + 'Create it under Storage with this exact name (public), on the same project as SUPABASE_URL.';
        }

        const err = new Error(message);
        err.statusCode = isMissingBucket || isRls ? 503 : 500;
        err.storageError = error;
        throw err;
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    return data.publicUrl;
}

module.exports = {
    BUCKETS,
    buildStoragePath,
    uploadMulterFile,
};
