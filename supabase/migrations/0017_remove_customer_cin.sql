-- Remove CIN from future customer writes while preserving balances and consent.
create or replace function public.save_customer_profiles(entries jsonb, editing uuid default null) returns integer
language plpgsql security invoker set search_path=public as $$
declare r jsonb; changed integer; total integer:=0; fee numeric; p jsonb;
begin
  perform accrue_customer_bills();
  for r in select value from jsonb_array_elements(entries) loop
    p:=coalesce(r->'profile','{}'::jsonb)-'cin';
    insert into customer_master(kind,name,amount)
      select 'agent',p->>'agent',0 where coalesce(p->>'agent','')<>'' on conflict(kind,name) do nothing;
    insert into customer_master(kind,name,amount)
      select 'plan',p->>'plan',(r->>'monthly_rent')::numeric where coalesce(p->>'plan','')<>'' on conflict(kind,name) do nothing;
    select coalesce(sum(amount),0) into fee from customer_master where kind='channel' and (p->'channels') ? name;
    if editing is null then
      insert into customers(customer_code,name,phone,area,profile,is_active,monthly_rent,channel_fee,balance,discount)
      values(r->>'customer_code',r->>'name',r->>'phone',r->>'area',p,(r->>'is_active')::boolean,
        (r->>'monthly_rent')::numeric,fee,(r->>'balance')::numeric,coalesce((r->>'discount')::numeric,0))
      on conflict(customer_code) do nothing;
    else
      update customers set customer_code=r->>'customer_code',name=r->>'name',phone=r->>'phone',area=r->>'area',
        profile=p,is_active=(r->>'is_active')::boolean,monthly_rent=(r->>'monthly_rent')::numeric,
        channel_fee=fee,discount=coalesce((r->>'discount')::numeric,0) where id=editing;
    end if;
    get diagnostics changed=row_count;
    total:=total+changed;
  end loop;
  return total;
end $$;

create or replace function public.commit_import(rows jsonb,kind text,file_name text) returns void
language plpgsql security invoker as $$ declare r jsonb; cid uuid;begin
for r in select * from jsonb_array_elements(rows) loop
insert into customers(customer_code,name,phone,address,area,notes,is_active,opted_out)
values(r->>'customer_code',r->>'name',r->>'phone',r->>'address',r->>'area',r->>'notes',coalesce((r->>'is_active')::boolean,true),coalesce((r->>'opted_out')::boolean,false))
on conflict(customer_code) do update set name=excluded.name,phone=excluded.phone,address=excluded.address,area=excluded.area,notes=excluded.notes returning id into cid;
if kind='UNPAID' then insert into monthly_bills(customer_id,bill_month,unpaid_amount,due_date,payment_status) values(cid,r->>'bill_month',(r->>'unpaid_amount')::numeric,(r->>'due_date')::date,r->>'payment_status') on conflict(customer_id,bill_month) do update set unpaid_amount=excluded.unpaid_amount,due_date=excluded.due_date,payment_status=excluded.payment_status;end if;
end loop;
insert into import_batches(kind,file_name,row_count) values(kind,file_name,jsonb_array_length(rows));insert into audit_logs(action,payload) values('IMPORT',jsonb_build_object('count',jsonb_array_length(rows)));end $$;

create or replace function public.queue_campaign(campaign uuid,allow_resend boolean default false) returns void language plpgsql security invoker as $$ declare c campaigns;begin
select * into c from campaigns where id=campaign for update;if c.status<>'DRAFT' then return;end if;
insert into message_deliveries(campaign_id,customer_id,monthly_bill_id,recipient_phone,template_data,rendered_message)
select c.id,u.id,b.id,u.phone,
 jsonb_build_object('id',c.target_filter->>'message_id','unpaid',c.type='PAYMENT_REMINDER',
  'name',u.name,'area',coalesce(u.area,''),'customer_code',u.customer_code,'phone',u.phone,'unpaid_amount',b.unpaid_amount)
 || case when c.type='PAYMENT_RECEIPT' then jsonb_build_object('receipt',true,'paid_amount',c.target_filter->>'paid_amount') else '{}'::jsonb end,
 replace(replace(replace(replace(replace(replace(replace(c.template,
  '{{name}}',u.name),'{{area}}',coalesce(u.area,'')),'{{customer_code}}',u.customer_code),
  '{{phone}}',u.phone),'{{amount}}',coalesce(trim_scale(b.unpaid_amount)::text,'')),
  '{{month}}',coalesce(to_char(to_date(b.bill_month,'YYYY-MM'),'FMMonth YYYY'),'')),
  '{{paid_amount}}',coalesce(c.target_filter->>'paid_amount',''))
from customers u left join monthly_bills b on b.customer_id=u.id and b.bill_month=c.bill_month and c.type='PAYMENT_REMINDER'
where (c.type<>'PAYMENT_RECEIPT' or (jsonb_array_length(c.target_filter->'ids')=1 and c.target_filter->>'paid_amount' is not null))
and u.is_active and not u.opted_out and u.phone ~ '^[1-9][0-9]{10,14}$' and (c.type<>'PAYMENT_REMINDER' or (b.id is not null and b.payment_status<>'PAID' and b.unpaid_amount>0))
and (coalesce(c.target_filter->>'area','')='' or u.area=c.target_filter->>'area')
and (jsonb_array_length(coalesce(c.target_filter->'ids','[]'))=0 or c.target_filter->'ids' ? u.id::text)
and (allow_resend or c.type<>'PAYMENT_REMINDER' or not exists(select 1 from message_deliveries d where d.monthly_bill_id=b.id and d.status not in ('FAILED','SKIPPED')));
update campaigns set status='QUEUED' where id=c.id;end $$;

-- Templates using a removed customer field must be reviewed before they can send.
update public.message_template_master set active=false where position('{{cin}}' in body)>0;
update public.customers set profile=profile-'cin' where profile ? 'cin';
update public.message_deliveries set template_data=template_data-'cin' where template_data ? 'cin';
update public.campaigns c set target_filter=jsonb_set(c.target_filter,'{rows}',
 (select coalesce(jsonb_agg(item-'cin' order by ordinality),'[]'::jsonb) from jsonb_array_elements(c.target_filter->'rows') with ordinality as entries(item,ordinality)))
where jsonb_typeof(c.target_filter->'rows')='array' and exists(select 1 from jsonb_array_elements(case when jsonb_typeof(c.target_filter->'rows')='array' then c.target_filter->'rows' else '[]'::jsonb end) item where item ? 'cin');
drop function if exists public.update_customer_cins(jsonb);
alter table public.customers drop column if exists cin;
