-- Phumtify Upgrade SQL
-- นำไฟล์นี้ไปวางรันใน Supabase Dashboard -> SQL Editor ได้เลยครับ

-- 1) เปิดสิทธิ์แก้ไขข้อมูลเพลง (สำหรับปุ่ม "แก้ไข" ในหน้า Admin)
drop policy if exists "public update tracks" on public.tracks;
create policy "public update tracks" on public.tracks
  for update using (true) with check (true);

-- 2) เปิดสิทธิ์จัดการเพลย์ลิสต์ในฐานข้อมูล (เผื่อใช้งานซิงค์ข้ามเครื่องในอนาคต)
drop policy if exists "public insert playlists" on public.playlists;
create policy "public insert playlists" on public.playlists
  for insert with check (true);

drop policy if exists "public update playlists" on public.playlists;
create policy "public update playlists" on public.playlists
  for update using (true) with check (true);

drop policy if exists "public delete playlists" on public.playlists;
create policy "public delete playlists" on public.playlists
  for delete using (true);

drop policy if exists "public insert playlist tracks" on public.playlist_tracks;
create policy "public insert playlist tracks" on public.playlist_tracks
  for insert with check (true);

drop policy if exists "public update playlist tracks" on public.playlist_tracks;
create policy "public update playlist tracks" on public.playlist_tracks
  for update using (true) with check (true);

drop policy if exists "public delete playlist tracks" on public.playlist_tracks;
create policy "public delete playlist tracks" on public.playlist_tracks
  for delete using (true);


-- =====================================================================
-- 3) [แนะนำ] ล็อกหน้า Admin ให้เฉพาะอีเมลเจ้าของเว็บเพิ่ม/แก้/ลบเพลงได้
--    วิธีใช้งาน:
--    1. ไปที่ Supabase -> Authentication -> Users -> Add user (สร้างบัญชีแอดมินของคุณ)
--    2. ลบเครื่องหมาย -- ข้างล่างออก แล้วเปลี่ยน 'YOUR_EMAIL@example.com' เป็นอีเมลของคุณ
--    3. กด Run จากนั้นเข้าสู่ระบบที่มุมขวาบนของหน้า /admin ได้ทันที
-- =====================================================================

-- drop policy if exists "public insert tracks" on public.tracks;
-- drop policy if exists "public update tracks" on public.tracks;
-- drop policy if exists "public delete tracks" on public.tracks;
--
-- create policy "admin insert tracks" on public.tracks
--   for insert to authenticated
--   with check ((auth.jwt() ->> 'email') = 'YOUR_EMAIL@example.com');
--
-- create policy "admin update tracks" on public.tracks
--   for update to authenticated
--   using ((auth.jwt() ->> 'email') = 'YOUR_EMAIL@example.com')
--   with check ((auth.jwt() ->> 'email') = 'YOUR_EMAIL@example.com');
--
-- create policy "admin delete tracks" on public.tracks
--   for delete to authenticated
--   using ((auth.jwt() ->> 'email') = 'YOUR_EMAIL@example.com');
--
-- drop policy if exists "public upload music files" on storage.objects;
-- drop policy if exists "public update music files" on storage.objects;
-- drop policy if exists "public delete music files" on storage.objects;
--
-- create policy "admin upload music files" on storage.objects
--   for insert to authenticated
--   with check (bucket_id in ('audio', 'covers', 'lyrics') and (auth.jwt() ->> 'email') = 'YOUR_EMAIL@example.com');
--
-- create policy "admin update music files" on storage.objects
--   for update to authenticated
--   using (bucket_id in ('audio', 'covers', 'lyrics') and (auth.jwt() ->> 'email') = 'YOUR_EMAIL@example.com');
--
-- create policy "admin delete music files" on storage.objects
--   for delete to authenticated
--   using (bucket_id in ('audio', 'covers', 'lyrics') and (auth.jwt() ->> 'email') = 'YOUR_EMAIL@example.com');
