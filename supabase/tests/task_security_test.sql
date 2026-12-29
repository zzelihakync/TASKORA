begin;

create extension if not exists pgtap with schema extensions;

select plan(87);

-- Fixed fixtures are rolled back at the end of this test file.
-- Auth fixture users are inserted as postgres; the auth.users INSERT trigger still runs.
insert into auth.users (id, email)
values
  ('a1111111-1111-4111-8111-111111111111', 'taskora-a@test.invalid'),
  ('b2222222-2222-4222-8222-222222222222', 'taskora-b@test.invalid')
on conflict (id) do nothing;

select is(
  (select count(*) from public.task_lists where owner_id = 'a1111111-1111-4111-8111-111111111111' and is_personal),
  1::bigint,
  'signup trigger creates exactly one personal list for user A'
);
select is(
  (select count(*) from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and is_personal),
  1::bigint,
  'signup trigger creates exactly one personal list for user B'
);
select is(
  (select count(*) from public.task_lists where owner_id = 'a1111111-1111-4111-8111-111111111111' and not is_personal),
  1::bigint,
  'signup trigger creates exactly one workspace list for user A'
);
select is(
  (select count(*) from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and not is_personal),
  1::bigint,
  'signup trigger creates exactly one workspace list for user B'
);

-- Simulate a user who existed before this migration and therefore lacks a list.
delete from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222';

insert into public.task_lists (owner_id, is_personal)
select id, true
from auth.users
on conflict (owner_id) where is_personal do nothing;
insert into public.task_lists (owner_id, is_personal, name)
select id, false, 'Çalışma Alanı'
from auth.users
on conflict (owner_id, name) where (not is_personal) do nothing;

select is(
  (select count(*) from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and is_personal),
  1::bigint,
  'backfill creates one list for a pre-existing user'
);
select is(
  (select count(*) from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and not is_personal),
  1::bigint,
  'backfill creates one workspace list for a pre-existing user'
);

insert into public.task_lists (owner_id, is_personal)
select id, true
from auth.users
on conflict (owner_id) where is_personal do nothing;
insert into public.task_lists (owner_id, is_personal, name)
select id, false, 'Çalışma Alanı'
from auth.users
on conflict (owner_id, name) where (not is_personal) do nothing;

select is(
  (select count(*) from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and is_personal),
  1::bigint,
  're-running the backfill does not create a duplicate list'
);
select is(
  (select count(*) from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and not is_personal),
  1::bigint,
  're-running the backfill does not create a duplicate workspace list'
);

select is(
  (select indisunique from pg_index where indexrelid = 'public.task_lists_one_personal_per_owner_idx'::regclass),
  true,
  'a unique partial index enforces one personal list per user'
);
select is(
  (select indisunique from pg_index where indexrelid = 'public.task_lists_unique_workspace_name_per_owner_idx'::regclass),
  true,
  'a unique partial index enforces one workspace list per user'
);
select ok(
  pg_get_functiondef('public.create_personal_task_list_for_new_user()'::regprocedure) ilike '%on conflict%do nothing%',
  'signup trigger uses conflict-safe list creation'
);
select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgname = 'on_auth_user_created_create_personal_list'
      and not tgisinternal
  ),
  'signup trigger is installed on auth.users'
);
select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.tasks'::regclass
      and tgname = 'set_task_updated_at_before_update'
      and not tgisinternal
  ),
  'updated_at trigger is installed on tasks'
);

insert into public.tasks (id, list_id, title, created_at, updated_at)
select 'c3333333-3333-4333-8333-333333333333', id, 'A protected', '2000-01-01 UTC', '2000-01-01 UTC'
from public.task_lists where owner_id = 'a1111111-1111-4111-8111-111111111111' and is_personal;
insert into public.tasks (id, list_id, title, created_at, updated_at)
select 'd4444444-4444-4444-8444-444444444444', id, 'A editable', '2000-01-01 UTC', '2000-01-01 UTC'
from public.task_lists where owner_id = 'a1111111-1111-4111-8111-111111111111' and is_personal;
insert into public.tasks (id, list_id, title, created_at, updated_at)
select 'e5555555-5555-4555-8555-555555555555', id, 'A removable', '2000-01-01 UTC', '2000-01-01 UTC'
from public.task_lists where owner_id = 'a1111111-1111-4111-8111-111111111111' and is_personal;
insert into public.tasks (id, list_id, title, created_at, updated_at)
select 'f6666666-6666-4666-8666-666666666666', id, 'B task', '2000-01-01 UTC', '2000-01-01 UTC'
from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and is_personal;
insert into public.tasks (id, list_id, title, created_at, updated_at)
select 'a7777777-7777-4777-8777-777777777777', id, 'A workspace task', '2000-01-01 UTC', '2000-01-01 UTC'
from public.task_lists where owner_id = 'a1111111-1111-4111-8111-111111111111' and not is_personal;
insert into public.tasks (id, list_id, title, created_at, updated_at)
select 'b8888888-8888-4888-8888-888888888888', id, 'B workspace task', '2000-01-01 UTC', '2000-01-01 UTC'
from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and not is_personal;

select set_config('taskora.test.list_a', (select id::text from public.task_lists where owner_id = 'a1111111-1111-4111-8111-111111111111' and is_personal), true);
select set_config('taskora.test.list_b', (select id::text from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and is_personal), true);
select set_config('taskora.test.list_a_workspace', (select id::text from public.task_lists where owner_id = 'a1111111-1111-4111-8111-111111111111' and not is_personal), true);
select set_config('taskora.test.list_b_workspace', (select id::text from public.task_lists where owner_id = 'b2222222-2222-4222-8222-222222222222' and not is_personal), true);
select set_config('taskora.test.task_a_protected', 'c3333333-3333-4333-8333-333333333333', true);
select set_config('taskora.test.task_a_editable', 'd4444444-4444-4444-8444-444444444444', true);
select set_config('taskora.test.task_a_removable', 'e5555555-5555-4555-8555-555555555555', true);
select set_config('taskora.test.task_b', 'f6666666-6666-4666-8666-666666666666', true);

-- Catalog and privilege assertions run before switching to the authenticated role.
select is(
  (select prosecdef from pg_proc where oid = 'public.create_personal_task_list_for_new_user()'::regprocedure),
  true,
  'signup function is SECURITY DEFINER'
);
select is(
  (select pg_get_userbyid(proowner)::text from pg_proc where oid = 'public.create_personal_task_list_for_new_user()'::regprocedure),
  'postgres',
  'signup function is owned by postgres'
);
select ok(
  coalesce((select proconfig @> array['search_path=""'] from pg_proc where oid = 'public.create_personal_task_list_for_new_user()'::regprocedure), false),
  'signup function has an empty search_path'
);
select is(has_function_privilege('anon', 'public.create_personal_task_list_for_new_user()', 'EXECUTE'), false, 'anon cannot execute the signup function directly');
select is(has_function_privilege('authenticated', 'public.create_personal_task_list_for_new_user()', 'EXECUTE'), false, 'authenticated users cannot execute the signup function directly');
select is((select relrowsecurity from pg_class where oid = 'public.task_lists'::regclass), true, 'RLS is enabled on task_lists');
select is((select relrowsecurity from pg_class where oid = 'public.tasks'::regclass), true, 'RLS is enabled on tasks');
select is(has_table_privilege('anon', 'public.task_lists', 'SELECT'), false, 'anon cannot read task_lists');
select is(has_table_privilege('anon', 'public.tasks', 'SELECT'), false, 'anon cannot read tasks');
select is(has_table_privilege('authenticated', 'public.task_lists', 'INSERT'), false, 'authenticated users cannot create or forge list rows');
select is(has_table_privilege('authenticated', 'public.task_lists', 'UPDATE'), false, 'authenticated users cannot update list rows');
select is(has_table_privilege('authenticated', 'public.task_lists', 'DELETE'), false, 'authenticated users cannot delete list rows');
select is(has_column_privilege('authenticated', 'public.task_lists', 'owner_id', 'UPDATE'), false, 'authenticated users cannot change list ownership');
select is(has_column_privilege('authenticated', 'public.task_lists', 'owner_id', 'INSERT'), false, 'authenticated users cannot set list ownership');
select is(has_column_privilege('authenticated', 'public.task_lists', 'is_personal', 'UPDATE'), false, 'authenticated users cannot change list type');
select is(has_column_privilege('authenticated', 'public.tasks', 'id', 'INSERT'), false, 'authenticated users cannot choose task IDs');
select is(has_column_privilege('authenticated', 'public.tasks', 'id', 'UPDATE'), false, 'authenticated users cannot change task IDs');
select is(has_column_privilege('authenticated', 'public.tasks', 'list_id', 'INSERT'), true, 'authenticated users can select a list when creating a task');
select is(has_column_privilege('authenticated', 'public.tasks', 'list_id', 'UPDATE'), false, 'authenticated users cannot move existing tasks between lists');
select is(has_column_privilege('authenticated', 'public.tasks', 'created_at', 'INSERT'), false, 'authenticated users cannot set task creation time');
select is(has_column_privilege('authenticated', 'public.tasks', 'created_at', 'UPDATE'), false, 'authenticated users cannot change task creation time');
select is(has_column_privilege('authenticated', 'public.tasks', 'updated_at', 'INSERT'), false, 'authenticated users cannot set task update time');
select is(has_column_privilege('authenticated', 'public.tasks', 'updated_at', 'UPDATE'), false, 'authenticated users cannot change task update time');
select is(has_column_privilege('authenticated', 'public.tasks', 'title', 'UPDATE'), true, 'authenticated users can edit task titles');
select is(has_column_privilege('authenticated', 'public.tasks', 'completed', 'UPDATE'), true, 'authenticated users can complete tasks');
select is(has_column_privilege('authenticated', 'public.tasks', 'priority', 'UPDATE'), true, 'authenticated users can edit task priority');
select ok(
  exists (
    select 1 from pg_attribute
    where attrelid = 'public.tasks'::regclass
      and attname = 'description'
      and not attisdropped
      and not attnotnull
  ),
  'task description exists and allows NULL'
);
select is(has_column_privilege('authenticated', 'public.tasks', 'description', 'INSERT'), true, 'authenticated users can set a task description');
select is(has_column_privilege('authenticated', 'public.tasks', 'description', 'UPDATE'), true, 'authenticated users can edit a task description');

-- User A: own data is visible and own CRUD works.
set local role authenticated;
set local request.jwt.claim.sub = 'a1111111-1111-4111-8111-111111111111';

select is((select count(*) from public.task_lists where is_personal), 1::bigint, 'user A sees only their personal list');
select is(
  (select count(*) from public.task_lists where id = current_setting('taskora.test.list_b')::uuid),
  0::bigint,
  'user A cannot read user B task list'
);
select is(
  (select count(*) from public.task_lists where id = current_setting('taskora.test.list_b_workspace')::uuid),
  0::bigint,
  'user A cannot read user B workspace list'
);
select is(
  (select count(*) from public.tasks where id = current_setting('taskora.test.task_b')::uuid),
  0::bigint,
  'user A cannot read user B personal task'
);
select is(
  (select count(*) from public.tasks where id = 'b8888888-8888-4888-8888-888888888888'),
  0::bigint,
  'user A cannot read user B workspace task'
);
select is((select count(*) from public.tasks where list_id = current_setting('taskora.test.list_a')::uuid), 3::bigint, 'user A has three tasks in their personal list');
select is((select count(*) from public.tasks where list_id = current_setting('taskora.test.list_a_workspace')::uuid), 1::bigint, 'user A workspace task is stored in the workspace list');
select results_eq(
  $$insert into public.tasks (list_id, title, description) values (current_setting('taskora.test.list_a')::uuid, 'No description', null) returning description is null$$,
  array[true]::boolean[],
  'a task can be created without a description'
);
select results_eq(
  $$insert into public.tasks (list_id, title, description) values (current_setting('taskora.test.list_a')::uuid, 'Long description', repeat('x', 1000)) returning char_length(description)$$,
  array[1000]::integer[],
  'a 1000-character description is accepted on insert'
);
select throws_ok(
  $$insert into public.tasks (list_id, title, description) values (current_setting('taskora.test.list_a')::uuid, 'Too long', repeat('x', 1001))$$,
  '23514',
  null,
  'a 1001-character description is rejected on insert'
);
select throws_ok(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, '')$$,
  '23514',
  null,
  'empty task titles are rejected'
);
select throws_ok(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, '   ')$$,
  '23514',
  null,
  'whitespace-only task titles are rejected'
);
select throws_ok(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, repeat('x', 301))$$,
  '23514',
  null,
  'task titles longer than 300 characters are rejected'
);
select throws_ok(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, E'\t\t')$$,
  '23514',
  null,
  'tab-only task titles are rejected'
);
select throws_ok(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, E'\n\r\n')$$,
  '23514',
  null,
  'newline-only task titles are rejected'
);
select results_eq(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, '  TASKORA  ') returning title$$,
  array['TASKORA']::text[],
  'leading and trailing spaces are trimmed on insert'
);
select results_eq(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, E'\t Yeni\t  görev \r\n') returning title$$,
  array[E'Yeni\t  görev']::text[],
  'outer whitespace is trimmed while internal whitespace is preserved'
);
select results_eq(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, E' \t' || repeat('x', 300) || E'\r\n ') returning char_length(title)$$,
  array[300]::integer[],
  'a normalized 300-character title is accepted on insert'
);
select throws_ok(
  $$insert into public.tasks (list_id, title, priority) values (current_setting('taskora.test.list_a')::uuid, 'Valid title', 'invalid')$$,
  '23514',
  null,
  'invalid task priorities are rejected'
);
select results_eq(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, 'A inserted') returning title$$,
  array['A inserted']::text[],
  'user A can insert a task into their own list'
);
select results_eq(
  $$update public.tasks set title = 'A updated' where id = current_setting('taskora.test.task_a_editable')::uuid returning title$$,
  array['A updated']::text[],
  'user A can update their own task'
);
select results_eq(
  $$update public.tasks set description = repeat('x', 1000) where id = current_setting('taskora.test.task_a_editable')::uuid returning char_length(description)$$,
  array[1000]::integer[],
  'a 1000-character description is accepted on update'
);
select throws_ok(
  $$update public.tasks set description = repeat('x', 1001) where id = current_setting('taskora.test.task_a_editable')::uuid$$,
  '23514',
  null,
  'a 1001-character description is rejected on update'
);
select is(
  (select char_length(description) from public.tasks where id = current_setting('taskora.test.task_a_editable')::uuid),
  1000,
  'rejected description update preserves the previous value'
);
select results_eq(
  $$update public.tasks set description = null where id = current_setting('taskora.test.task_a_editable')::uuid returning description is null$$,
  array[true]::boolean[],
  'a task description can be cleared to NULL'
);
select ok(
  (select updated_at > timestamptz '2000-01-01 UTC' from public.tasks where id = current_setting('taskora.test.task_a_editable')::uuid),
  'task update trigger refreshes updated_at'
);
select results_eq(
  $$update public.tasks set title = E' \tGüncellendi\r\n ' where id = current_setting('taskora.test.task_a_editable')::uuid returning title$$,
  array['Güncellendi']::text[],
  'leading and trailing whitespace is trimmed on update'
);
select throws_ok(
  $$update public.tasks set title = E' \t\n\r ' where id = current_setting('taskora.test.task_a_editable')::uuid$$,
  '23514',
  null,
  'whitespace-only title is rejected on update'
);
select is(
  (select title from public.tasks where id = current_setting('taskora.test.task_a_editable')::uuid),
  'Güncellendi',
  'rejected whitespace update preserves the previous title'
);
select results_eq(
  $$update public.tasks set title = E' \t' || repeat('x', 300) || E'\r\n ' where id = current_setting('taskora.test.task_a_editable')::uuid returning char_length(title)$$,
  array[300]::integer[],
  'a normalized 300-character title is accepted on update'
);
select throws_ok(
  $$update public.tasks set title = repeat('x', 301) where id = current_setting('taskora.test.task_a_editable')::uuid$$,
  '23514',
  null,
  'a 301-character title is rejected on update'
);
select throws_ok(
  $$update public.tasks set updated_at = timestamptz '1999-01-01 UTC' where id = current_setting('taskora.test.task_a_editable')::uuid$$,
  '42501',
  null,
  'users cannot change updated_at with direct SQL'
);
select throws_ok(
  $$update public.tasks set created_at = timestamptz '1999-01-01 UTC' where id = current_setting('taskora.test.task_a_editable')::uuid$$,
  '42501',
  null,
  'users cannot change created_at with direct SQL'
);
select throws_ok(
  $$update public.tasks set list_id = current_setting('taskora.test.list_b')::uuid where id = current_setting('taskora.test.task_a_protected')::uuid$$,
  '42501',
  null,
  'users cannot move a task to another list with direct SQL'
);
select results_eq(
  $$delete from public.tasks where id = current_setting('taskora.test.task_a_removable')::uuid returning title$$,
  array['A removable']::text[],
  'user A can delete their own task'
);

-- User B: cannot read, alter, delete, or create tasks in A's list.
set local request.jwt.claim.sub = 'b2222222-2222-4222-8222-222222222222';

select is((select count(*) from public.task_lists where is_personal), 1::bigint, 'user B sees only their personal list');
select is((select count(*) from public.tasks where list_id = current_setting('taskora.test.list_b')::uuid), 1::bigint, 'user B has one task in their personal list');
select is((select count(*) from public.tasks where list_id = current_setting('taskora.test.list_b_workspace')::uuid), 1::bigint, 'user B workspace task is stored in the workspace list');
select is((select count(*) from public.tasks where id = 'a7777777-7777-4777-8777-777777777777'), 0::bigint, 'user B cannot read user A workspace task');
select is_empty(
  $$update public.tasks set title = 'unauthorized edit' where id = current_setting('taskora.test.task_a_protected')::uuid returning id$$,
  'user B cannot update user A task'
);
select is_empty(
  $$update public.tasks set description = 'unauthorized description' where id = current_setting('taskora.test.task_a_protected')::uuid returning id$$,
  'user B cannot change user A task description'
);
select is_empty(
  $$delete from public.tasks where id = current_setting('taskora.test.task_a_protected')::uuid returning id$$,
  'user B cannot delete user A task'
);
select throws_ok(
  $$insert into public.tasks (list_id, title) values (current_setting('taskora.test.list_a')::uuid, 'unauthorized task')$$,
  '42501',
  null,
  'user B cannot insert a task into user A list'
);
select results_eq(
  $$update public.tasks set title = 'B updated' where id = current_setting('taskora.test.task_b')::uuid returning title$$,
  array['B updated']::text[],
  'user B can update their own task'
);
select results_eq(
  $$delete from public.tasks where id = current_setting('taskora.test.task_b')::uuid returning title$$,
  array['B updated']::text[],
  'user B can delete their own task'
);

select * from finish();
rollback;
