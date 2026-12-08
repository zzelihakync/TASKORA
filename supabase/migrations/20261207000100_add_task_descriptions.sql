-- Add optional task descriptions without changing existing task rows or RLS.
alter table public.tasks
  add column description text;

alter table public.tasks
  add constraint tasks_description_length_check
  check (description is null or char_length(description) <= 1000);

-- Keep the existing column-level privilege model and allow only this new field.
grant insert (description) on public.tasks to authenticated;
grant update (description) on public.tasks to authenticated;
