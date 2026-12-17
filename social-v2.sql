create table if not exists social_saves(
  post_id bigint references social_media on delete cascade,
  user_id uuid default auth.uid() references profiles(id) on delete cascade,
  primary key(post_id,user_id));
alter table social_saves enable row level security;
drop policy if exists sm_sv_own on social_saves;
create policy sm_sv_own on social_saves for all to authenticated
  using(user_id=auth.uid()) with check(user_id=auth.uid());
