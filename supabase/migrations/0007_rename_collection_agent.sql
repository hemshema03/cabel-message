create function public.rename_collection_agent(old_name text, new_name text) returns void
language plpgsql security invoker set search_path=public as $$
begin
  if new_name is null or length(trim(new_name)) = 0 or length(trim(new_name)) > 200 then
    raise exception 'Enter a collection agent name of up to 200 characters.';
  end if;
  update customer_master set name=trim(new_name) where kind='agent' and name=old_name;
  if not found then
    raise exception 'Collection agent not found. Refresh and try again.';
  end if;
  update customers set profile=jsonb_set(profile, '{agent}', to_jsonb(trim(new_name)))
    where profile->>'agent'=old_name;
end $$;
revoke all on function public.rename_collection_agent(text,text) from public,anon;
grant execute on function public.rename_collection_agent(text,text) to authenticated;
