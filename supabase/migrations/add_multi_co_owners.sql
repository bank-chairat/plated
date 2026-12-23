-- Replaces the single co_owner_id/co_owner_status columns on recipes and
-- recipe_cooks with proper join tables, so a recipe or a cook log can have
-- more than one co-owner (capped at 5). Each row tracks its own
-- pending/accepted status independently — this is what lets one invitee's
-- acceptance show up in their feed/byline without affecting any other
-- invitee who hasn't responded yet.

-- ============================================================================
-- recipe_co_owners
-- ============================================================================

create table if not exists public.recipe_co_owners (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (recipe_id, user_id)
);

alter table public.recipe_co_owners enable row level security;

-- Recipes are publicly readable (recipes_select_any), so who's invited /
-- co-owns one is not sensitive — same visibility as the recipe itself.
create policy "recipe_co_owners_select_any"
  on public.recipe_co_owners for select
  using (true);

-- Only the recipe's owner can invite, always starting as 'pending', and
-- only the owner can set themselves as invited_by (so invites can't be
-- forged as coming from someone else).
create policy "recipe_co_owners_insert_by_owner"
  on public.recipe_co_owners for insert
  with check (
    status = 'pending'
    and invited_by = auth.uid()
    and user_id <> auth.uid()
    and auth.uid() = (select r.user_id from public.recipes r where r.id = recipe_id)
  );

-- The invitee can only flip their own row from pending to accepted — they
-- cannot edit anyone else's invite, and cannot set any status other than
-- 'accepted' (declining is a delete, see below).
create policy "recipe_co_owners_accept_own"
  on public.recipe_co_owners for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and status = 'accepted');

-- The recipe owner can cancel a pending invite or remove a co-owner; the
-- invitee/co-owner can decline or leave on their own.
create policy "recipe_co_owners_delete_by_owner_or_self"
  on public.recipe_co_owners for delete
  using (
    auth.uid() = user_id
    or auth.uid() = (select r.user_id from public.recipes r where r.id = recipe_id)
  );

-- Cap co-owners at 5 per recipe.
create or replace function public.check_recipe_co_owner_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.recipe_co_owners where recipe_id = new.recipe_id) >= 5 then
    raise exception 'A recipe can have at most 5 co-owners';
  end if;
  return new;
end;
$$;

drop trigger if exists recipe_co_owners_cap on public.recipe_co_owners;
create trigger recipe_co_owners_cap
  before insert on public.recipe_co_owners
  for each row
  execute function public.check_recipe_co_owner_cap();

-- ============================================================================
-- cook_co_owners
-- ============================================================================

create table if not exists public.cook_co_owners (
  id uuid primary key default gen_random_uuid(),
  cook_id uuid not null references public.recipe_cooks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (cook_id, user_id)
);

alter table public.cook_co_owners enable row level security;

create policy "cook_co_owners_select_any"
  on public.cook_co_owners for select
  using (true);

create policy "cook_co_owners_insert_by_owner"
  on public.cook_co_owners for insert
  with check (
    status = 'pending'
    and invited_by = auth.uid()
    and user_id <> auth.uid()
    and auth.uid() = (select rc.user_id from public.recipe_cooks rc where rc.id = cook_id)
  );

create policy "cook_co_owners_accept_own"
  on public.cook_co_owners for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and status = 'accepted');

create policy "cook_co_owners_delete_by_owner_or_self"
  on public.cook_co_owners for delete
  using (
    auth.uid() = user_id
    or auth.uid() = (select rc.user_id from public.recipe_cooks rc where rc.id = cook_id)
  );

create or replace function public.check_cook_co_owner_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.cook_co_owners where cook_id = new.cook_id) >= 5 then
    raise exception 'A cook can have at most 5 co-owners';
  end if;
  return new;
end;
$$;

drop trigger if exists cook_co_owners_cap on public.cook_co_owners;
create trigger cook_co_owners_cap
  before insert on public.cook_co_owners
  for each row
  execute function public.check_cook_co_owner_cap();

-- ============================================================================
-- Backfill from the old single co-owner columns
-- ============================================================================

insert into public.recipe_co_owners (recipe_id, user_id, invited_by, status, created_at)
select r.id, r.co_owner_id, r.user_id, r.co_owner_status, r.updated_at
from public.recipes r
where r.co_owner_id is not null
  and r.co_owner_status in ('pending', 'accepted')
on conflict (recipe_id, user_id) do nothing;

insert into public.cook_co_owners (cook_id, user_id, invited_by, status, created_at)
select rc.id, rc.co_owner_id, rc.user_id, rc.co_owner_status, rc.created_at
from public.recipe_cooks rc
where rc.co_owner_id is not null
  and rc.co_owner_status in ('pending', 'accepted')
on conflict (cook_id, user_id) do nothing;

-- ============================================================================
-- Drop the old single-co-owner columns and their policies/triggers
-- ============================================================================

drop policy if exists "co-owners can respond to and edit their recipe collaboration" on public.recipes;
drop policy if exists "co-owners can update their own collaboration status" on public.recipe_cooks;

alter table public.recipes drop column if exists co_owner_id;
alter table public.recipes drop column if exists co_owner_status;
alter table public.recipe_cooks drop column if exists co_owner_id;
alter table public.recipe_cooks drop column if exists co_owner_status;

-- Recipe co-owners (accepted) can edit the recipe itself, same editing
-- right the old co_owner_id column granted.
create policy "accepted recipe co-owners can edit the recipe"
  on public.recipes for update
  using (
    exists (
      select 1 from public.recipe_co_owners rco
      where rco.recipe_id = recipes.id
        and rco.user_id = auth.uid()
        and rco.status = 'accepted'
    )
  )
  with check (
    exists (
      select 1 from public.recipe_co_owners rco
      where rco.recipe_id = recipes.id
        and rco.user_id = auth.uid()
        and rco.status = 'accepted'
    )
  );
