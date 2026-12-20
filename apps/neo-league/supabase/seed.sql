-- NEO League local seed data. Keep it free of real personal data.
-- Runs only on local `supabase db reset`/`start`, never on the cloud project.

-- Local development: every window is open now so the app can be used
-- end to end. Production dates are the migration defaults (D5).
update public.nl_event_settings set
  registration_opens_at = now() - interval '1 day',
  registration_closes_at = now() + interval '30 days',
  finder_opens_at = now() - interval '1 day',
  finder_closes_at = now() + interval '30 days',
  withdraw_deadline_at = now() + interval '40 days',
  reinstate_until_at = now() + interval '40 days',
  match_draft_at = now() + interval '31 days',
  match_accept_until_at = now() + interval '33 days',
  -- Placeholder until the owner sends the real list (D9).
  universities = array[
    'RMIT University Vietnam',
    'Ho Chi Minh City University of Technology (HCMUT)',
    'University of Science, VNU-HCM',
    'University of Economics Ho Chi Minh City (UEH)',
    'FPT University HCMC'
  ]
where id = 1;
