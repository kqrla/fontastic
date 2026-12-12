DROP POLICY IF EXISTS "auth upload handwriting" ON storage.objects;
DROP POLICY IF EXISTS "auth read handwriting" ON storage.objects;
DROP POLICY IF EXISTS "auth update handwriting" ON storage.objects;
CREATE POLICY "owners upload handwriting" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'handwriting' AND (storage.foldername(name))[1] = (select auth.uid()::text));
CREATE POLICY "owners read handwriting" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'handwriting' AND (storage.foldername(name))[1] = (select auth.uid()::text));
CREATE POLICY "owners update handwriting" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'handwriting' AND (storage.foldername(name))[1] = (select auth.uid()::text))
  WITH CHECK (bucket_id = 'handwriting' AND (storage.foldername(name))[1] = (select auth.uid()::text));