-- NEO League: email-and-password accounts (D26).
-- R1.auth.one-account-per-email: a staff invite is claimed only by a confirmed
-- email address, whichever way the person signs in. An email account exists
-- before its address is confirmed, so the claim must check it.

create or replace function public.nl_claim_staff_invites()
returns setof public.nl_staff_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
  v_email text;
  v_invite public.nl_staff_invites;
begin
  select lower(u.email) into v_email
  from auth.users u
  where u.id = v_uid and u.email_confirmed_at is not null;
  for v_invite in
    select * from public.nl_staff_invites i
    where i.email = v_email and i.claimed_at is null
    for update
  loop
    if exists (select 1 from public.nl_profiles p where p.user_id = v_uid) then
      perform public.nl_raise('NL_STAFF_CANNOT_PARTICIPATE');
    end if;
    insert into public.nl_staff (user_id, role, granted_by)
    values (v_uid, v_invite.role, v_invite.invited_by)
    on conflict do nothing;
    update public.nl_staff_invites
      set claimed_at = now(), claimed_by = v_uid
      where id = v_invite.id;
    perform public.nl_audit(
      'staff.claim', 'nl_staff_invites', v_invite.id::text,
      null, jsonb_build_object('email', v_email, 'role', v_invite.role), null
    );
  end loop;
  return query select s.role from public.nl_staff s where s.user_id = v_uid;
end;
$$;
