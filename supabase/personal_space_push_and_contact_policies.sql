-- Keep browser push endpoints unique so each device has one subscription row.
create unique index if not exists personal_push_subscriptions_endpoint_key
on public.personal_push_subscriptions(endpoint);

-- Accepted emergency contacts may view only their own accepted invitation row.
drop policy if exists emergency_contacts_contact_select on public.emergency_access_contacts;
create policy emergency_contacts_contact_select
on public.emergency_access_contacts
for select to authenticated
using (contact_user_id=(select auth.uid()) and status='accepted');
