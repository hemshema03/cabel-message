create or replace function public.queue_campaign(campaign uuid,allow_resend boolean default false) returns void language plpgsql security invoker as $$ declare c campaigns;begin
select * into c from campaigns where id=campaign for update;if c.status<>'DRAFT' then return;end if;
insert into message_deliveries(campaign_id,customer_id,monthly_bill_id,recipient_phone,template_data,rendered_message)
select c.id,u.id,b.id,u.phone,
 jsonb_build_object('id',c.target_filter->>'message_id','unpaid',c.type='PAYMENT_REMINDER',
  'name',u.name,'area',coalesce(u.area,''),'customer_code',u.customer_code,'cin',coalesce(u.cin,''),'phone',u.phone,'unpaid_amount',b.unpaid_amount)
 || case when c.type='PAYMENT_RECEIPT' then jsonb_build_object('receipt',true,'paid_amount',c.target_filter->>'paid_amount') else '{}'::jsonb end,
 replace(replace(replace(replace(replace(replace(replace(replace(c.template,
  '{{name}}',u.name),'{{area}}',coalesce(u.area,'')),'{{customer_code}}',u.customer_code),
  '{{cin}}',coalesce(u.cin,'')),'{{phone}}',u.phone),'{{amount}}',coalesce(trim_scale(b.unpaid_amount)::text,'')),
  '{{month}}',coalesce(to_char(to_date(b.bill_month,'YYYY-MM'),'FMMonth YYYY'),'')),
  '{{paid_amount}}',coalesce(c.target_filter->>'paid_amount',''))
from customers u left join monthly_bills b on b.customer_id=u.id and b.bill_month=c.bill_month and c.type='PAYMENT_REMINDER'
where (c.type<>'PAYMENT_RECEIPT' or (jsonb_array_length(c.target_filter->'ids')=1 and c.target_filter->>'paid_amount' is not null))
and u.is_active and not u.opted_out and u.phone ~ '^[1-9][0-9]{10,14}$' and (c.type<>'PAYMENT_REMINDER' or (b.id is not null and b.payment_status<>'PAID' and b.unpaid_amount>0))
and (coalesce(c.target_filter->>'area','')='' or u.area=c.target_filter->>'area')
and (jsonb_array_length(coalesce(c.target_filter->'ids','[]'))=0 or c.target_filter->'ids' ? u.id::text)
and (allow_resend or c.type<>'PAYMENT_REMINDER' or not exists(select 1 from message_deliveries d where d.monthly_bill_id=b.id and d.status not in ('FAILED','SKIPPED')));
update campaigns set status='QUEUED' where id=c.id;end $$;
