
create policy "auth upload handwriting" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'handwriting');

create policy "auth read handwriting" on storage.objects
  for select to authenticated
  using (bucket_id = 'handwriting');

create policy "auth update handwriting" on storage.objects
  for update to authenticated
  using (bucket_id = 'handwriting');
