create table public.portfolio_media (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,100}$'),
  revision integer not null default 1 check (revision > 0),
  draft jsonb not null,
  published jsonb,
  published_at timestamptz
);
alter table public.portfolio_media enable row level security;
revoke all on public.portfolio_media from public, anon, authenticated;
grant select, insert, update on public.portfolio_media to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media', 'portfolio-media', false, 3145728, array['image/webp']);
