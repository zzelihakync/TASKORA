-- Give every account a separate work-area list while preserving its personal list.
-- The owner-based RLS policies remain unchanged; tasks stay isolated by list_id.
create unique index task_lists_unique_workspace_name_per_owner_idx
  on public.task_lists (owner_id, name)
  where (not is_personal);

create or replace function public.create_personal_task_list_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.task_lists (owner_id, is_personal)
  values (new.id, true)
  on conflict (owner_id) where (is_personal) do nothing;

  insert into public.task_lists (owner_id, is_personal, name)
  values (new.id, false, 'Çalışma Alanı')
  on conflict (owner_id, name) where (not is_personal) do nothing;

  return new;
end;
$$;

alter function public.create_personal_task_list_for_new_user() owner to postgres;
revoke all on function public.create_personal_task_list_for_new_user() from public, anon, authenticated;
grant execute on function public.create_personal_task_list_for_new_user() to postgres;

-- Existing users keep their personal list and task rows. Only a missing work list is added.
insert into public.task_lists (owner_id, is_personal, name)
select id, false, 'Çalışma Alanı'
from auth.users
on conflict (owner_id, name) where (not is_personal) do nothing;
