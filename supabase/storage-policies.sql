-- Optional: only if you cannot use SUPABASE_SERVICE_ROLE_KEY on the server.
-- Preferred fix: set SUPABASE_SERVICE_ROLE_KEY in .env (server-side only).
--
-- Run in Supabase → SQL Editor after creating public buckets:
-- avatars, course-files, homeworks, resources

-- Avatars
CREATE POLICY "avatars_select_public"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'avatars');

CREATE POLICY "avatars_insert_public"
ON storage.objects FOR INSERT TO public
WITH CHECK (bucket_id = 'avatars');

CREATE POLICY "avatars_update_public"
ON storage.objects FOR UPDATE TO public
USING (bucket_id = 'avatars');

-- Course files
CREATE POLICY "course_files_select_public"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'course-files');

CREATE POLICY "course_files_insert_public"
ON storage.objects FOR INSERT TO public
WITH CHECK (bucket_id = 'course-files');

CREATE POLICY "course_files_update_public"
ON storage.objects FOR UPDATE TO public
USING (bucket_id = 'course-files');

-- Homeworks
CREATE POLICY "homeworks_select_public"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'homeworks');

CREATE POLICY "homeworks_insert_public"
ON storage.objects FOR INSERT TO public
WITH CHECK (bucket_id = 'homeworks');

CREATE POLICY "homeworks_update_public"
ON storage.objects FOR UPDATE TO public
USING (bucket_id = 'homeworks');

-- Resources
CREATE POLICY "resources_select_public"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'resources');

CREATE POLICY "resources_insert_public"
ON storage.objects FOR INSERT TO public
WITH CHECK (bucket_id = 'resources');

CREATE POLICY "resources_update_public"
ON storage.objects FOR UPDATE TO public
USING (bucket_id = 'resources');
