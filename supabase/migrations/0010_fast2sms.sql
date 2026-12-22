begin;
-- Preserve prior message IDs and acknowledgement history.
alter table public.message_deliveries rename column waha_message_id to provider_message_id;
alter table public.message_deliveries rename column waha_session to provider;
alter table public.message_deliveries alter column provider drop default;
alter table public.message_deliveries add column template_data jsonb;

create or replace function public.queue_campaign(campaign uuid,allow_resend boolean default false) returns void language plpgsql security invoker as $$ declare c campaigns;begin
select * into c from campaigns where id=campaign for update;if c.status<>'DRAFT' then return;end if;
insert into message_deliveries(campaign_id,customer_id,monthly_bill_id,recipient_phone,template_data,rendered_message)
select c.id,u.id,b.id,u.phone,
 jsonb_build_object('id',c.target_filter->>'message_id','unpaid',c.type='PAYMENT_REMINDER',
                    'name',u.name,'area',coalesce(u.area,''),'unpaid_amount',b.unpaid_amount),
 replace(replace(replace(replace(c.template,'{{name}}',u.name),'{{area}}',coalesce(u.area,'')),'{{amount}}',coalesce(trim_scale(b.unpaid_amount)::text,'')),'{{month}}',coalesce(to_char(to_date(b.bill_month,'YYYY-MM'),'FMMonth YYYY'),''))
from customers u left join monthly_bills b on b.customer_id=u.id and b.bill_month=c.bill_month and c.type='PAYMENT_REMINDER'
where u.is_active and not u.opted_out and u.phone ~ '^[1-9][0-9]{10,14}$' and (c.type<>'PAYMENT_REMINDER' or (b.id is not null and b.payment_status<>'PAID' and b.unpaid_amount>0))
and (coalesce(c.target_filter->>'area','')='' or u.area=c.target_filter->>'area')
and (jsonb_array_length(coalesce(c.target_filter->'ids','[]'))=0 or c.target_filter->'ids' ? u.id::text)
and (allow_resend or c.type<>'PAYMENT_REMINDER' or not exists(select 1 from message_deliveries d where d.monthly_bill_id=b.id and d.status not in ('FAILED','SKIPPED')));
update campaigns set status='QUEUED' where id=c.id;end $$;

create or replace function public.recover_queue() returns void language plpgsql security definer set search_path=public as $$
begin
 update message_deliveries set status=case when dispatch_started_at is null then 'QUEUED' else 'UNKNOWN' end,
 last_error=case when dispatch_started_at is null then 'Recovered interrupted preparation' else 'Send interrupted; reconcile with provider before retry' end,claim_token=null
 where status='PROCESSING' and claimed_at<now()-interval '90 seconds';
 update message_deliveries set status='UNKNOWN',last_error='Legacy send interrupted; reconcile with provider before retry' where status='SENDING' and updated_at<now()-interval '5 minutes';
end $$;
create or replace function public.apply_delivery_ack(delivery uuid) returns void language plpgsql security definer set search_path=public as $$
declare a delivery_acks;d message_deliveries;
begin
 select * into d from message_deliveries where id=$1 for update;
 select * into a from delivery_acks where session=d.provider and message_id=d.provider_message_id;
 if not found then return;end if;
 update message_deliveries set
 status=case when a.ack>=3 then 'READ' when a.ack=2 and d.status<>'READ' then 'DELIVERED' when a.ack=1 and d.status not in ('DELIVERED','READ') then 'SENT' when a.ack=-1 and d.status not in ('DELIVERED','READ') then 'FAILED' else d.status end,
 sent_at=case when a.ack>=1 then coalesce(sent_at,a.received_at) else sent_at end,
 delivered_at=case when a.ack>=2 then coalesce(delivered_at,a.received_at) else delivered_at end,
 read_at=case when a.ack>=3 then coalesce(read_at,a.received_at) else read_at end,
 last_error=case when a.ack=-1 then 'Provider reported delivery failure' else last_error end where id=$1;
end $$;
create or replace function public.record_delivery_ack(session_name text,message_id text,ack_value int) returns void language plpgsql security definer set search_path=public as $$
declare d record;
begin
 perform pg_advisory_xact_lock(hashtextextended($1||':'||$2,0));
 if ack_value not between -1 and 4 then raise exception 'Invalid acknowledgement';end if;
 insert into delivery_acks(session,message_id,ack) values($1,$2,$3) on conflict on constraint delivery_acks_pkey do update set ack=case when excluded.ack=-1 and delivery_acks.ack<2 then -1 else greatest(delivery_acks.ack,excluded.ack) end;
 for d in select id from message_deliveries where provider=$1 and provider_message_id=$2 loop perform apply_delivery_ack(d.id);end loop;
end $$;
create or replace function public.finish_queue(owner uuid,delivery uuid,outcome text,message_id text default null,failure text default null,session_name text default 'default') returns void language plpgsql security definer set search_path=public as $$
begin
 if $4 is not null then perform pg_advisory_xact_lock(hashtextextended($6||':'||$4,0));end if;
 if outcome not in ('SENT','FAILED','UNKNOWN') then raise exception 'Invalid outcome';end if;
 update message_deliveries set status=$3,provider_message_id=$4,provider=$6,last_error=$5,sent_at=case when $3='SENT' then now() else sent_at end,claim_token=null
 where id=$2 and claim_token=$1 and status='PROCESSING';
 if not found then raise exception 'Claim no longer owned';end if;
 perform apply_delivery_ack($2);
end $$;
commit;
