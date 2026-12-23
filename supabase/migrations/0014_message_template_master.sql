create table public.message_template_master (
 id text primary key check (id ~ '^[1-9][0-9]*$' and id <> '51984'),
 label text not null,
 body text not null,
 unpaid boolean not null default false,
 active boolean not null default true,
 updated_at timestamptz not null default now()
);
alter table public.message_template_master enable row level security;
revoke all on public.message_template_master from public, anon, authenticated;
grant select, insert, update on public.message_template_master to service_role;
