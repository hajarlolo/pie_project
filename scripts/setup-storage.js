/**
 * Verify / create Supabase Storage buckets.
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env
 *
 * Usage: node scripts/setup-storage.js
 */
require('dotenv').config();
const { ensureStorageBuckets, REQUIRED_BUCKET_NAMES } = require('../utils/ensureStorageBuckets');

(async () => {
    console.log('Required buckets:', REQUIRED_BUCKET_NAMES.join(', '));
    const result = await ensureStorageBuckets();
    if (result.ok) {
        console.log('All storage buckets are ready.');
        process.exit(0);
    }
    console.error('Setup incomplete:', result);
    process.exit(1);
})();
