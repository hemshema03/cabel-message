create table public.payment_settings (
 id boolean primary key default true check (id),
 gpay text not null,
 link text not null
);
alter table public.payment_settings enable row level security;
revoke all on public.payment_settings from public, anon, authenticated;
grant select, insert, update on public.payment_settings to service_role;
