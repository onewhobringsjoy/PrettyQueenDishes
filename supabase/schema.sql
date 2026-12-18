-- PRETTY QUEEN DISHES: DATABASE AND STORAGE SETUP
-- Run this entire file in Supabase SQL Editor.
-- Then follow README.md to create the first administrator and storage bucket.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  description text,
  category text default 'Other',
  price numeric(12,2) not null check (price >= 0),
  image_url text,
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_media (
  id uuid primary key default gen_random_uuid(),
  title text,
  category text,
  media_url text not null,
  media_type text not null check (media_type in ('image','video')),
  storage_path text not null,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

-- Keep this script compatible if you already ran an earlier draft.
alter table public.products
  add column if not exists category text default 'Other';

alter table public.gallery_media
  add column if not exists storage_path text,
  add column if not exists category text;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  customer_phone text not null check (char_length(customer_phone) between 5 and 25),
  delivery_address text not null check (char_length(delivery_address) between 1 and 300),
  notes text,
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  total numeric(12,2) not null check (total >= 0),
  status text not null default 'pending' check (status in ('pending','processing','completed','cancelled')),
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.gallery_media enable row level security;
alter table public.orders enable row level security;

drop policy if exists "admin can read own admin record" on public.admin_users;
create policy "admin can read own admin record" on public.admin_users
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "public can read available products" on public.products;
create policy "public can read available products" on public.products
for select to anon, authenticated using (available = true);

drop policy if exists "admin full product access" on public.products;
create policy "admin full product access" on public.products
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

drop policy if exists "public can read public gallery" on public.gallery_media;
create policy "public can read public gallery" on public.gallery_media
for select to anon, authenticated using (is_public = true);

drop policy if exists "admin full gallery access" on public.gallery_media;
create policy "admin full gallery access" on public.gallery_media
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

drop policy if exists "visitors can submit pending orders" on public.orders;
create policy "visitors can submit pending orders" on public.orders
for insert to anon, authenticated with check (status = 'pending');

drop policy if exists "admin can read orders" on public.orders;
create policy "admin can read orders" on public.orders
for select to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

drop policy if exists "admin can update orders" on public.orders;
create policy "admin can update orders" on public.orders
for update to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

grant usage on schema public to anon, authenticated;
grant select on public.products, public.gallery_media to anon, authenticated;
grant insert, update, delete on public.products, public.gallery_media to authenticated;
grant select on public.admin_users to authenticated;
grant insert (customer_name, customer_phone, delivery_address, notes, items, total)
on public.orders to anon, authenticated;
grant select, update on public.orders to authenticated;

-- Storage bucket: public reads, admin-only writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'food-media',
  'food-media',
  true,
  104857600,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public can view food media" on storage.objects;
create policy "public can view food media" on storage.objects
for select to anon, authenticated using (bucket_id = 'food-media');

drop policy if exists "admins can upload food media" on storage.objects;
create policy "admins can upload food media" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'food-media'
  and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
);

drop policy if exists "admins can update food media" on storage.objects;
create policy "admins can update food media" on storage.objects
for update to authenticated
using (
  bucket_id = 'food-media'
  and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
)
with check (
  bucket_id = 'food-media'
  and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
);

drop policy if exists "admins can delete food media" on storage.objects;
create policy "admins can delete food media" on storage.objects
for delete to authenticated
using (
  bucket_id = 'food-media'
  and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
);
