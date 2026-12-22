-- R8.admin.no-show (D31): a registered team that never checked in. In its
-- own migration because a new enum value cannot be used in the transaction
-- that adds it.
alter type public.nl_team_status add value if not exists 'no_show';
