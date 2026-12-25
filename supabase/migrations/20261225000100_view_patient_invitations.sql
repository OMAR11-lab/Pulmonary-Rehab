-- Allow assigned clinicians and active administrators to view previously created
-- patient activation links without exposing token_hash.

alter table public.patient_invitations
  add column if not exists activation_url text;

drop policy if exists "patient_invitations_read_scoped" on public.patient_invitations;
create policy "patient_invitations_read_scoped" on public.patient_invitations
for select to authenticated
using (
  public.is_active_admin()
  or (
    public.is_active_pulmonologist()
    and exists (
      select 1 from public.patients p
      where p.id = patient_invitations.patient_id
        and p.assigned_clinician_id = auth.uid()
    )
  )
);

revoke all on public.patient_invitations from anon, authenticated;
grant select (id, patient_id, phone, activation_url, expires_at, used_at, created_by, created_at)
  on public.patient_invitations to authenticated;
