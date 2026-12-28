-- #11 Milestone payments
-- Run this in Supabase SQL Editor once.

create table if not exists public.contract_milestones (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete cascade,
  title text not null,
  amount numeric(14, 2) not null check (amount > 0),
  sort_order integer not null default 0,
  status text not null default 'pending',
  payment_status text not null default 'unpaid',
  paystack_reference text,
  delivery_notes text,
  submitted_at timestamptz,
  review_deadline timestamptz,
  released_at timestamptz,
  platform_fee_percent numeric(5, 2),
  platform_fee_amount numeric(14, 2),
  freelancer_payout_amount numeric(14, 2),
  paystack_transfer_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contract_milestones_contract_id_idx
  on public.contract_milestones (contract_id);

alter table public.contract_milestones enable row level security;

-- Parties on the parent contract can read milestones
drop policy if exists "milestones_select_parties" on public.contract_milestones;
create policy "milestones_select_parties" on public.contract_milestones
  for select using (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and (c.client_id = auth.uid() or c.freelancer_id = auth.uid())
    )
  );

-- Parties can insert/update/delete while planning (client or freelancer)
drop policy if exists "milestones_insert_parties" on public.contract_milestones;
create policy "milestones_insert_parties" on public.contract_milestones
  for insert with check (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and (c.client_id = auth.uid() or c.freelancer_id = auth.uid())
    )
  );

drop policy if exists "milestones_update_parties" on public.contract_milestones;
create policy "milestones_update_parties" on public.contract_milestones
  for update using (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and (c.client_id = auth.uid() or c.freelancer_id = auth.uid())
    )
  );

drop policy if exists "milestones_delete_parties" on public.contract_milestones;
create policy "milestones_delete_parties" on public.contract_milestones
  for delete using (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and (c.client_id = auth.uid() or c.freelancer_id = auth.uid())
        and payment_status = 'unpaid'
    )
  );

-- Service role bypasses RLS for cron / transfers
