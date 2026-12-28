-- D24: check-in staff, invited like judges. In its own migration because a
-- new enum value cannot be used in the transaction that adds it.
alter type public.nl_staff_role add value if not exists 'checkin';
