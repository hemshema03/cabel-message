create function public.edit_priced_master(master_kind text, old_name text, new_name text, new_amount numeric) returns void
language plpgsql security invoker set search_path=public as $$
begin
  if master_kind not in ('plan','channel') or new_name is null or length(trim(new_name)) not between 1 and 200
    or new_amount is null or new_amount < 0 or new_amount > 9999999999 or new_amount <> round(new_amount,2) then
    raise exception 'Invalid name or amount.';
  end if;
  perform accrue_customer_bills();
  update customer_master set name=trim(new_name), amount=new_amount where kind=master_kind and name=old_name;
  if not found then raise exception 'Item not found. Refresh and try again.'; end if;
  if master_kind='plan' then
    update customers set profile=jsonb_set(profile,'{plan}',to_jsonb(trim(new_name))) where profile->>'plan'=old_name;
  else
    update customers set profile=jsonb_set(profile,'{channels}',(select coalesce(jsonb_agg(case when value=to_jsonb(old_name) then to_jsonb(trim(new_name)) else value end order by ord), '[]'::jsonb) from jsonb_array_elements(profile->'channels') with ordinality as c(value,ord)))
      where jsonb_typeof(profile->'channels')='array' and (profile->'channels') ? old_name;
    update customers set channel_fee=(select coalesce(sum(amount),0) from customer_master where kind='channel' and (customers.profile->'channels') ? name)
      where jsonb_typeof(profile->'channels')='array' and (profile->'channels') ? trim(new_name);
  end if;
end $$;

create function public.delete_priced_master(master_kind text, old_name text) returns void
language plpgsql security invoker set search_path=public as $$
begin
  if master_kind not in ('plan','channel') then raise exception 'Invalid item type.'; end if;
  if exists(select 1 from customers where (master_kind='plan' and profile->>'plan'=old_name)
    or (master_kind='channel' and jsonb_typeof(profile->'channels')='array' and (profile->'channels') ? old_name)) then
    raise exception 'This item is assigned to customers. Remove or change their assignments before deleting it.';
  end if;
  delete from customer_master where kind=master_kind and name=old_name;
  if not found then raise exception 'Item not found. Refresh and try again.'; end if;
end $$;
revoke all on function public.edit_priced_master(text,text,text,numeric), public.delete_priced_master(text,text) from public,anon;
grant execute on function public.edit_priced_master(text,text,text,numeric), public.delete_priced_master(text,text) to authenticated;
