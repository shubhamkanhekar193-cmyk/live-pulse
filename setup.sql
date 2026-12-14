create table if not exists profiles(id uuid primary key references auth.users on delete cascade, username text, display_name text, bio text);
alter table profiles add column if not exists bio text;
alter table profiles add column if not exists avatar_url text;
insert into profiles(id,username,display_name)
  select id,'user_'||left(id::text,8),split_part(email,'@',1) from auth.users on conflict(id) do nothing;

create table if not exists social_media(id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  kind text not null check(kind in('post','reel','story')), url text not null, path text not null,
  is_video boolean not null default false, caption text, created_at timestamptz not null default now());
create table if not exists social_likes(post_id bigint references social_media on delete cascade,
  user_id uuid default auth.uid() references profiles(id) on delete cascade, primary key(post_id,user_id));
create table if not exists social_comments(id bigint generated always as identity primary key,
  post_id bigint not null references social_media on delete cascade,
  user_id uuid not null default auth.uid() references profiles(id) on delete cascade, body text not null);
create table if not exists social_follows(follower_id uuid default auth.uid() references profiles(id) on delete cascade,
  following_id uuid references profiles(id) on delete cascade, primary key(follower_id,following_id));
create table if not exists social_messages(id bigint generated always as identity primary key,
  sender_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  recipient_id uuid not null references profiles(id) on delete cascade, body text not null, created_at timestamptz default now());

alter table profiles enable row level security;
alter table social_media enable row level security;
alter table social_likes enable row level security;
alter table social_comments enable row level security;
alter table social_follows enable row level security;
alter table social_messages enable row level security;

do $$ declare r record; begin
  for r in select policyname,tablename from pg_policies where schemaname in('public','storage') and policyname like 'sm\_%' loop
    execute format('drop policy %I on %s', r.policyname, case when r.tablename='objects' then 'storage.objects' else r.tablename end);
  end loop; end $$;

create policy sm_p_read on profiles for select to authenticated using(true);
create policy sm_p_add on profiles for insert to authenticated with check(id=auth.uid());
create policy sm_p_edit on profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy sm_m_read on social_media for select to authenticated using(kind<>'story' or created_at>now()-interval '24 hours');
create policy sm_m_own on social_media for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy sm_l_read on social_likes for select to authenticated using(true);
create policy sm_l_own on social_likes for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy sm_c_read on social_comments for select to authenticated using(true);
create policy sm_c_own on social_comments for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy sm_f_read on social_follows for select to authenticated using(true);
create policy sm_f_own on social_follows for all to authenticated using(follower_id=auth.uid()) with check(follower_id=auth.uid());
create policy sm_dm_read on social_messages for select to authenticated using(auth.uid() in(sender_id,recipient_id));
create policy sm_dm_send on social_messages for insert to authenticated with check(sender_id=auth.uid());

insert into storage.buckets(id,name,public) values('media','media',true) on conflict(id) do update set public=true;
create policy sm_s_add on storage.objects for insert to authenticated with check(bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy sm_s_del on storage.objects for delete to authenticated using(bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
