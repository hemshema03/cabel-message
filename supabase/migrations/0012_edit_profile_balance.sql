-- Save the profile and its edited balance in one transaction.
create function public.save_customer_profile_with_balance(entry jsonb, account uuid, expected numeric)
returns integer language plpgsql security invoker set search_path=public as $$
declare actual numeric; amount numeric; changed integer;
begin
  amount:=(entry->>'balance')::numeric;
  if amount is null or amount < -9999999999 or amount > 9999999999 or amount <> round(amount,2) or expected is null then
    raise exception 'Enter a valid outstanding amount.';
  end if;
  perform accrue_customer_bills();
  select balance into actual from customers where id=account for update;
  if not found or actual <> expected then raise exception 'Outstanding amount changed. Refresh and try again.'; end if;
  changed:=save_customer_profiles(jsonb_build_array(entry),account);
  if changed<>1 then raise exception 'Customer could not be updated.'; end if;
  update customers set balance=amount where id=account;
  return changed;
end $$;
revoke all on function public.save_customer_profile_with_balance(jsonb,uuid,numeric) from public,anon;
grant execute on function public.save_customer_profile_with_balance(jsonb,uuid,numeric) to authenticated;
