-- MVP data model: one personal list per account, with tasks attached to that list.
create table public.task_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  is_personal boolean not null default true,
  name text not null default 'Kişisel listem' check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create unique index task_lists_one_personal_per_owner_idx
  on public.task_lists (owner_id)
  where is_personal;

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.task_lists (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  completed boolean not null default false,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_list_id_created_at_idx on public.tasks (list_id, created_at desc);

create function public.set_task_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.set_task_updated_at() from public, anon, authenticated;

create trigger set_task_updated_at_before_update
  before update on public.tasks
  for each row execute function public.set_task_updated_at();

-- Create each user's personal list at signup, including before email verification.
create function public.create_personal_task_list_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.task_lists (owner_id)
  values (new.id)
  on conflict (owner_id) where is_personal do nothing;

  return new;
end;
$$;

-- Supabase migrations run as postgres; this owner must bypass list RLS to create
-- the initial list. The function only writes the Auth user's own NEW.id.
alter function public.create_personal_task_list_for_new_user() owner to postgres;

revoke all on function public.create_personal_task_list_for_new_user() from public, anon, authenticated;
grant execute on function public.create_personal_task_list_for_new_user() to postgres;

create trigger on_auth_user_created_create_personal_list
  after insert on auth.users
  for each row execute function public.create_personal_task_list_for_new_user();

-- Backfill accounts created before this migration. The partial unique index and
-- conflict target make the statement safe to run again and race-safe with signup.
insert into public.task_lists (owner_id, is_personal)
select id, true
from auth.users
on conflict (owner_id) where is_personal do nothing;

alter table public.task_lists enable row level security;
alter table public.tasks enable row level security;

revoke all on table public.task_lists, public.tasks from public, anon, authenticated;
grant select on table public.task_lists to authenticated;
grant select, delete on table public.tasks to authenticated;
grant insert (list_id, title, completed, priority) on table public.tasks to authenticated;
grant update (title, completed, priority) on table public.tasks to authenticated;

create policy "Users can read their own personal list"
  on public.task_lists for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "Users can read tasks in their own list"
  on public.tasks for select to authenticated
  using (
    exists (
      select 1
      from public.task_lists
      where task_lists.id = tasks.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

create policy "Users can create tasks in their own list"
  on public.tasks for insert to authenticated
  with check (
    exists (
      select 1
      from public.task_lists
      where task_lists.id = tasks.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

create policy "Users can update tasks in their own list"
  on public.tasks for update to authenticated
  using (
    exists (
      select 1
      from public.task_lists
      where task_lists.id = tasks.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.task_lists
      where task_lists.id = tasks.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

create policy "Users can delete tasks in their own list"
  on public.tasks for delete to authenticated
  using (
    exists (
      select 1
      from public.task_lists
      where task_lists.id = tasks.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );
