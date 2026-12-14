alter table social_media add column if not exists category text;
alter table social_media add column if not exists title text;
alter table social_media add column if not exists is_question boolean not null default false;
alter table social_media alter column url drop not null;
alter table social_media alter column path drop not null;
