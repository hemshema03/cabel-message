grant update, delete on public.street_master to authenticated;

create function public.edit_street(street_id uuid, new_name text, new_area text, new_city text) returns void
language plpgsql security invoker set search_path=public as $$
begin
  if new_name is null or length(btrim(new_name)) not between 1 and 1000
    or new_area is null or length(btrim(new_area)) not between 1 and 1000
    or new_city is null or length(btrim(new_city)) not between 1 and 1000 then
    raise exception 'Enter a street name, area and city.';
  end if;
  update street_master set name=btrim(new_name), area=btrim(new_area), city=btrim(new_city) where id=street_id;
  if not found then raise exception 'Street not found. Refresh and try again.'; end if;
  update customers set area=btrim(new_area), profile=jsonb_set(jsonb_set(profile,'{street}',to_jsonb(btrim(new_name))),'{city}',to_jsonb(btrim(new_city)))
    where profile->>'street_id'=street_id::text;
end $$;

create function public.delete_street(street_id uuid) returns void
language plpgsql security invoker set search_path=public as $$
begin
  if exists(select 1 from customers where profile->>'street_id'=street_id::text) then
    raise exception 'This street is assigned to customers. Change their street before deleting it.';
  end if;
  delete from street_master where id=street_id;
  if not found then raise exception 'Street not found. Refresh and try again.'; end if;
end $$;
revoke all on function public.edit_street(uuid,text,text,text), public.delete_street(uuid) from public,anon;
grant execute on function public.edit_street(uuid,text,text,text), public.delete_street(uuid) to authenticated;
