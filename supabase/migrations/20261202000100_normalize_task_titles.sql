-- Normalize task titles before constraints run, without changing RLS or grants.
create function public.normalize_task_title_whitespace()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.title := pg_catalog.regexp_replace(
    new.title,
    '^[[:space:]]+|[[:space:]]+$',
    '',
    'g'
  );

  return new;
end;
$$;

revoke all on function public.normalize_task_title_whitespace()
  from public, anon, authenticated;

create trigger normalize_task_title_before_write
  before insert or update on public.tasks
  for each row
  execute function public.normalize_task_title_whitespace();

-- Add the stronger rule first, so the old rule remains if validation fails.
alter table public.tasks
  add constraint tasks_title_normalized_check
  check (
    char_length(title) between 1 and 300
    and title ~ '[^[:space:]]'
  );

alter table public.tasks
  drop constraint tasks_title_check;