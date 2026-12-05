-- InnoVault optional Supabase tables.
-- Apply in the Supabase SQL Editor as a project owner/admin.
-- Never expose the service_role key to the browser.

create table if not exists public.opportunity_catalog (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organization text not null default '',
  category text not null default 'other',
  description text not null default '',
  eligibility text not null default '',
  education_level text not null default 'not_specified',
  field_of_study text not null default '',
  location text not null default '',
  mode text not null default 'not_specified',
  paid_status text not null default 'not_specified',
  difficulty text not null default 'not_specified',
  benefits text not null default '',
  required_documents text not null default '',
  opens_on date,
  deadline date,
  official_url text not null default '',
  source_url text not null default '',
  last_verified_at timestamptz,
  verification_status text not null default 'needs_review',
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists opportunity_catalog_public_deadline_idx
  on public.opportunity_catalog (published, verification_status, deadline);

alter table public.opportunity_catalog enable row level security;

drop policy if exists "Public read verified opportunities" on public.opportunity_catalog;
create policy "Public read verified opportunities"
  on public.opportunity_catalog
  for select
  to anon, authenticated
  using (published = true and verification_status = 'verified');

grant select on public.opportunity_catalog to anon, authenticated;
revoke insert, update, delete on public.opportunity_catalog from anon, authenticated;

create table if not exists public.user_opportunity_tracking (
  owner_id uuid not null references auth.users(id) on delete cascade,
  external_id text not null,
  catalog_opportunity_id uuid references public.opportunity_catalog(id) on delete set null,
  title text not null,
  organization text not null default '',
  category text not null default 'other',
  application_status text not null default 'Not Started',
  personal_deadline date,
  private_notes text not null default '',
  opportunity_snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (owner_id, external_id)
);

alter table public.user_opportunity_tracking enable row level security;

drop policy if exists "Users read their opportunity tracker" on public.user_opportunity_tracking;
create policy "Users read their opportunity tracker"
  on public.user_opportunity_tracking
  for select
  to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Users insert their opportunity tracker" on public.user_opportunity_tracking;
create policy "Users insert their opportunity tracker"
  on public.user_opportunity_tracking
  for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users update their opportunity tracker" on public.user_opportunity_tracking;
create policy "Users update their opportunity tracker"
  on public.user_opportunity_tracking
  for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users delete their opportunity tracker" on public.user_opportunity_tracking;
create policy "Users delete their opportunity tracker"
  on public.user_opportunity_tracking
  for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.user_opportunity_tracking to authenticated;

create table if not exists public.innovault_workspace_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  payload_version integer not null default 1 check (payload_version = 1),
  updated_at timestamptz not null default now()
);

alter table public.innovault_workspace_snapshots enable row level security;

drop policy if exists "Users read their private workspace snapshot" on public.innovault_workspace_snapshots;
create policy "Users read their private workspace snapshot"
  on public.innovault_workspace_snapshots
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users insert their private workspace snapshot" on public.innovault_workspace_snapshots;
create policy "Users insert their private workspace snapshot"
  on public.innovault_workspace_snapshots
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users update their private workspace snapshot" on public.innovault_workspace_snapshots;
create policy "Users update their private workspace snapshot"
  on public.innovault_workspace_snapshots
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users delete their private workspace snapshot" on public.innovault_workspace_snapshots;
create policy "Users delete their private workspace snapshot"
  on public.innovault_workspace_snapshots
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.innovault_workspace_snapshots to authenticated;
