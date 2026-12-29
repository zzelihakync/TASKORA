# TASKORA

## Project Overview

TASKORA is a personal task management app for capturing work, organizing priorities, and tracking daily progress. It includes separate **Personal Area** and **Workspace** task lists for each signed-in user. The Workspace area is currently private to its owner; shared team workspaces are not part of the current feature set.

Production: [taskora.zelihakoyuncu.com](https://taskora.zelihakoyuncu.com)

## Features

- Email and password registration and sign-in with Supabase Authentication, including email confirmation and password recovery.
- Personal and Workspace areas with separate, persistent task lists.
- Create, edit, complete, and delete tasks.
- Optional task descriptions (up to 1,000 characters) and four priority levels: urgent, high, medium, and low.
- Search by task title, status and priority filters, and priority ordering with newest tasks first within each priority.
- Daily progress and task counts.
- Profile details and password management.
- Light and dark themes with responsive layouts for mobile and desktop.

## Tech Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4
- Supabase Authentication, PostgreSQL, and Row Level Security (RLS)
- `@supabase/ssr` and `@supabase/supabase-js`

## Architecture

The App Router server pages validate the Supabase session and provide initial user and area information. Client components handle interactive dashboard state, task forms, filters, and area navigation. Supabase browser and server clients use the SSR package to manage authentication cookies; the root proxy refreshes sessions for server-rendered routes.

Tasks are stored in `public.tasks` and belong to a row in `public.task_lists`. Each user's personal and workspace lists are separate. RLS policies use the authenticated user's ID and list ownership to restrict list and task access. A database trigger creates the user's lists during account creation. Schema changes are recorded as ordered SQL files under `supabase/migrations/`.

## Getting Started

### Prerequisites

- Node.js and npm
- A Supabase project for development

### Install and configure

1. Clone the repository and enter the project directory.

   ```bash
   git clone https://github.com/zzelihakync/TASKORA.git
   cd TASKORA
   ```

2. Install dependencies.

   ```bash
   npm install
   ```

3. Create a local environment file from the example.

   ```bash
   cp .env.example .env.local
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env.local`.

4. Set the two values described in [Environment Variables](#environment-variables) using the API settings for your development Supabase project. Do not commit `.env.local`.

5. Follow [Supabase Setup](#supabase-setup) to prepare that project before using the app.

## Environment Variables

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL of the Supabase project used by this environment. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key for that project. This is a browser-visible key; it is not a service-role secret. |

Both variables are required by the browser, server, and proxy Supabase clients. Obtain them from the intended Supabase project's API settings. Never put a database password, service-role key, or secret key in a `NEXT_PUBLIC_` variable or in source control.

## Supabase Setup

Use a development Supabase project that is separate from Production. Configure the environment variables above with that project's URL and publishable key.

Apply the SQL migrations in `supabase/migrations/` in filename order to the intended project. The migrations create the task-list and task schema, title validation, optional descriptions, and workspace lists. They also define RLS policies and the Auth trigger for list creation. Review the target project and pending migration list before applying schema changes. For the Supabase CLI workflow, authenticate and link only the intended development project, then apply pending migrations:

```bash
npx supabase login
npx supabase link --project-ref <development-project-ref>
npx supabase migration list
npx supabase db push
```

Replace `<development-project-ref>` with your development project's ref. Verify the linked project before `db push`; do not use a Production project for local feature development or tests.

In Supabase Authentication settings, configure the site URL and allowed redirect URLs for the origins you use, including the local callback (`http://localhost:3000/auth/callback`) and the deployed domain. Enable and configure email confirmation and password recovery to match your project settings.

The pgTAP security tests are in `supabase/tests/task_security_test.sql`. Run them only against a dedicated isolated local/test database after confirming the target. Never point test fixtures at Production.

## Local Development

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The development script starts Next.js with Node's system certificate store enabled. Available checks are:

```bash
npm run lint
npm run build
```

## Deployment

TASKORA is deployed through Vercel. Connect the GitHub repository to a Vercel project, configure the two Supabase environment variables in Vercel for the appropriate environments, and deploy using the Vercel dashboard or its supported Git integration. Do not commit deployment credentials or environment values.

Production is available at [https://taskora.zelihakoyuncu.com](https://taskora.zelihakoyuncu.com). Configure the Production Supabase Auth site and redirect URLs to match this domain.

## Screenshots

Screenshots have not been added yet. Product screenshots can be added here later; no placeholder images are used.

## Security

- Supabase publishable keys are intended for client use. They do not replace database authorization.
- RLS is the database security boundary for user-owned task lists and tasks. Keep it enabled and review policy changes with every schema change.
- Never commit `.env.local`, `.env.development.local`, database credentials, service-role keys, secret keys, or access tokens.
- The repository ignores local environment files, generated build output, dependencies, and Supabase temporary files. `.env.example` contains the required variable names with placeholder values only.
- Use a dedicated development/test Supabase project for migration and pgTAP work; verify the project ref before applying migrations or running tests.
- Report security issues privately to the repository owner rather than publishing credentials or personal data in an issue.

## License

TASKORA is licensed under the MIT License. See [LICENSE](LICENSE).

Copyright (c) 2026 Zeliha Koyuncu.
