-- The baby shopping list, in the same table as the hospital bag. Installed apps don't see the new columns.
alter table checklist_items
  drop constraint checklist_items_list_check,
  drop constraint checklist_items_status_check,
  add column priority text check (priority in ('must', 'nice', 'later')),
  add column note text check (char_length(note) between 1 and 200),
  add column chosen text check (char_length(chosen) between 1 and 64),
  add column ranking text[] check (cardinality(ranking) <= 100);

-- 'owner' and 'partner' are who said they're getting it.
alter table checklist_items
  add constraint checklist_items_list_check check (list in ('bag', 'baby')),
  add constraint checklist_items_status_check check (
    (list = 'bag' and status in ('todo', 'packed', 'hidden'))
    or (list = 'baby' and status in ('todo', 'have', 'owner', 'partner', 'ordered', 'borrowed', 'gift', 'hidden'))
  );

-- Products they're considering. `chosen` above is the one they picked, and `ranking` their order, first choice first.
create table baby_options (
  pregnancy_id uuid not null references pregnancies(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  item_id text not null check (char_length(item_id) between 1 and 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  price numeric(9, 2) check (price >= 0),
  shop text check (char_length(shop) between 1 and 500),
  buy_when text check (buy_when in ('now', 'sale', 'before', 'after')),
  note text check (char_length(note) between 1 and 500),
  updated_at timestamptz not null default now(),
  primary key (pregnancy_id, id)
);
create index baby_options_user_id_idx on baby_options (user_id);

-- One budget for the whole list. The currency is kept so both phones show the same one.
create table baby_budgets (
  pregnancy_id uuid primary key references pregnancies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(9, 2) check (amount >= 0),
  currency text not null check (currency in ('ILS', 'USD', 'EUR', 'GBP')),
  updated_at timestamptz not null default now()
);
create index baby_budgets_user_id_idx on baby_budgets (user_id);

create trigger baby_options_stamp before insert or update on baby_options for each row execute function stamp_checklist_item();
create trigger baby_budgets_stamp before insert or update on baby_budgets for each row execute function stamp_checklist_item();

alter table baby_options enable row level security;
alter table baby_budgets enable row level security;
create policy "baby_options: owner and partner" on baby_options for all
  using (is_pregnancy_owner(pregnancy_id) or is_accepted_pregnancy_member(pregnancy_id))
  with check (is_pregnancy_owner(pregnancy_id) or is_accepted_pregnancy_member(pregnancy_id));
create policy "baby_budgets: owner and partner" on baby_budgets for all
  using (is_pregnancy_owner(pregnancy_id) or is_accepted_pregnancy_member(pregnancy_id))
  with check (is_pregnancy_owner(pregnancy_id) or is_accepted_pregnancy_member(pregnancy_id));
revoke all on baby_options, baby_budgets from anon;
grant select, insert, update, delete on baby_options, baby_budgets to authenticated;
alter publication supabase_realtime add table baby_options, baby_budgets;

-- Deleting something they added deletes the products under it.
create function delete_item_options() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  delete from baby_options where pregnancy_id = old.pregnancy_id and item_id = old.id;
  return old;
end;
$$;
revoke all on function delete_item_options() from public, anon, authenticated;
create trigger checklist_items_delete_options after delete on checklist_items
  for each row when (old.list = 'baby') execute function delete_item_options();

-- As before, and now clears these tables too.
create or replace function delete_previous_pregnancy(target uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not is_pregnancy_owner(target) or target = my_current_pregnancy() then
    raise exception 'not_a_previous_pregnancy';
  end if;

  if not exists (select 1 from pregnancy_members where pregnancy_id = target and role = 'partner' and accepted_at is not null) then
    delete from pregnancies where id = target;
    return;
  end if;

  -- Removing the row would send her partner's phone to a "waiting" page, which would say something is new.
  delete from brain_dump_entries where pregnancy_id = target;
  delete from care_items where pregnancy_id = target;
  delete from birth_preferences where pregnancy_id = target;
  delete from checklist_items where pregnancy_id = target;
  delete from baby_options where pregnancy_id = target;
  delete from baby_budgets where pregnancy_id = target;
  delete from contraction_shares where pregnancy_id = target;
  delete from pregnancy_invites where pregnancy_id = target;
  update pregnancies set updates_off = true, lmp_date = created_at::date where id = target;
  insert into emptied_pregnancies values (target) on conflict do nothing;
end;
$$;
