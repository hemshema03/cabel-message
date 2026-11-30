alter table public.customers add column discount numeric(12,2) not null default 0 check(discount>=0);

create or replace function public.accrue_customer_bills() returns void language sql security invoker as $$
  update public.customers set
    balance=balance+case when is_active then greatest(monthly_rent+channel_fee-discount,0) *
      ((extract(year from local_month)-extract(year from next_charge))*12+
       extract(month from local_month)-extract(month from next_charge)+1) else 0 end,
    next_charge=(local_month + interval '1 month')::date
  from (select date_trunc('month', now() at time zone 'Asia/Kolkata')::date local_month) calendar
  where next_charge<=local_month;
$$;

create or replace function public.save_customer_profiles(entries jsonb, editing uuid default null) returns integer
language plpgsql security invoker set search_path=public as $$
declare r jsonb; changed integer; total integer:=0; fee numeric; p jsonb;
begin
  perform accrue_customer_bills();
  for r in select value from jsonb_array_elements(entries) loop
    p:=r->'profile';
    insert into customer_master(kind,name,amount)
      select 'agent',p->>'agent',0 where coalesce(p->>'agent','')<>'' on conflict(kind,name) do nothing;
    insert into customer_master(kind,name,amount)
      select 'plan',p->>'plan',(r->>'monthly_rent')::numeric where coalesce(p->>'plan','')<>'' on conflict(kind,name) do nothing;
    select coalesce(sum(amount),0) into fee from customer_master where kind='channel' and (p->'channels') ? name;
    if editing is null then
      insert into customers(customer_code,name,phone,area,cin,profile,is_active,monthly_rent,channel_fee,balance,discount)
      values(r->>'customer_code',r->>'name',r->>'phone',r->>'area',r->>'cin',p,(r->>'is_active')::boolean,
        (r->>'monthly_rent')::numeric,fee,(r->>'balance')::numeric,coalesce((r->>'discount')::numeric,0))
      on conflict(customer_code) do nothing;
    else
      update customers set customer_code=r->>'customer_code',name=r->>'name',phone=r->>'phone',area=r->>'area',
        cin=r->>'cin',profile=p,is_active=(r->>'is_active')::boolean,monthly_rent=(r->>'monthly_rent')::numeric,
        channel_fee=fee,discount=coalesce((r->>'discount')::numeric,0) where id=editing;
    end if;
    get diagnostics changed=row_count;
    total:=total+changed;
  end loop;
  return total;
end $$;

create function public.regenerate_customer_profile(entry jsonb, account uuid, carry numeric, expected numeric) returns integer
language plpgsql security invoker set search_path=public as $$
declare actual numeric; changed integer;
begin
  if carry is null or carry < 0 or carry > 9999999999 or carry <> round(carry,2) or expected is null then
    raise exception 'Enter a valid previous unpaid amount.';
  end if;
  perform accrue_customer_bills();
  select balance into actual from customers where id=account for update;
  if not found or actual <> expected then raise exception 'Outstanding amount changed. Refresh and try again.'; end if;
  changed:=save_customer_profiles(jsonb_build_array(entry),account);
  update customers set balance=carry+greatest(monthly_rent+channel_fee-discount,0) where id=account;
  return changed;
end $$;
revoke all on function public.regenerate_customer_profile(jsonb,uuid,numeric,numeric) from public,anon;
grant execute on function public.regenerate_customer_profile(jsonb,uuid,numeric,numeric) to authenticated;
