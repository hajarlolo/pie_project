const { assertSupabaseAdmin } = require('../utils/supabaseAdmin');
const { BUCKETS, buildStoragePath, uploadMulterFile } = require('../utils/storageUpload');

async function uploadFile(bucket, fileName, fileBuffer, mimeType) {
    const supabase = assertSupabaseAdmin();
    const { error } = await supabase.storage
        .from(bucket)
        .upload(fileName, fileBuffer, {
            contentType: mimeType,
            upsert: true,
        });

    if (error) throw error;
}

function getPublicUrl(bucket, fileName) {
    const supabase = assertSupabaseAdmin();
    const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return data.publicUrl;
}

module.exports = {
    BUCKETS,
    buildStoragePath,
    uploadMulterFile,
    uploadFile,
    getPublicUrl,
};
