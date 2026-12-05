# Database work

Supabase Postgres stores accounts, sessions, participants, expenses, settlements, monthly summaries, and usage quotas.
The application schema comes from [002_team3_app_schema.sql](migrations/002_team3_app_schema.sql).
For a new installation, run it once as an administrator who can assume the existing `csci201_lambda_app` login role.
The [managed Supabase instructions](#first-installation-on-managed-supabase-postgresql-17) cover the team project's role configuration.
This is a standalone migration that creates the private `team3_app` schema alongside the existing `public` tables and reporting views.
The original `001_initial_schema.sql` is retained as historical SQL.
Before switching any installation that used 001 for real application data, plan and verify a data transfer into `team3_app`.
Keep `team3_app` outside the schemas exposed by the Supabase Data API.
The Java API is the only client: it authenticates users, enforces ownership, and owns all writes.

Only the account holder has a login.
The people they split with are rows in `participants`, with an optional phone number for SMS reminders.
Every owned table cascades from `users`, so deleting an account deletes its data.
All money is stored as integer cents, and expense writes happen in one transaction so totals, items, shares, and payments stay consistent.

RLS is enabled with no policies, and `anon`/`authenticated` grants are revoked, so the public Supabase API cannot read these tables.
The backend connects through the Supabase pooler as `csci201_lambda_app`, the owner of the new application tables.
Keep database credentials only in Lambda configuration; never in `VITE_*`, the React bundle, or Git.
Java threads do not replace database transactions across separate Lambda instances; quota counters and settlement confirmation use atomic SQL for that reason.

For a disposable local PostgreSQL instance, create these roles as the local administrator before applying 002.

```sql
create role anon;
create role authenticated;
create role service_role;
create role csci201_lambda_app login noinherit;
```

From the repository root, run the JDBC tests against that disposable database.

```sh
POSTGRES_TEST_URL='jdbc:postgresql://127.0.0.1:55432/postgres?user=csci201_lambda_app' ./backend/mvnw -f backend/pom.xml -Dtest=JdbcApiFlowTest test
```

These tests truncate the application tables between scenarios and require a local database.

## First installation on managed Supabase PostgreSQL 17

The team project already has migration 002 installed.
For a fresh database with the same role configuration, the SQL Editor role `postgres` can administer `csci201_lambda_app` but its existing membership does not allow `SET ROLE`.
Prepare one copy of migration 002 in the SQL Editor and make the two insertions below before running the complete transaction once.

Immediately after `begin;`, add this guard and temporary membership.

```sql
do $precheck$
begin
    if current_user <> 'postgres' or exists (
        select 1 from pg_auth_members where roleid='csci201_lambda_app'::regrole
        and member='postgres'::regrole and grantor='postgres'::regrole
    ) then raise exception 'Unexpected preexisting role membership'; end if;
end;
$precheck$;
grant csci201_lambda_app to postgres with inherit false, set true granted by postgres;
```

Immediately before `commit;`, remove the membership granted by this transaction and check that the original membership still exists without `SET ROLE`.

```sql
reset role;
revoke csci201_lambda_app from postgres granted by postgres;
do $checks$
begin
    if current_user <> 'postgres' or pg_has_role(current_user,'csci201_lambda_app','SET')
        or not pg_has_role(current_user,'csci201_lambda_app','MEMBER') then
        raise exception 'Original role settings not restored';
    end if;
end;
$checks$;
```

## Migration 003: receipt images

[003_receipt_images.sql](migrations/003_receipt_images.sql) adds `team3_app.receipt_images`, one stored receipt photo per expense.
Nothing applies migrations automatically; the backend deploy only uploads the jar and checks `/health`, which does not touch the database.
The owner must run 003 manually in the Supabase SQL Editor before merging the backend change that uses it.
Use the same procedure as the first installation above: insert the precheck and the temporary `grant csci201_lambda_app to postgres ... set true` right after `begin;`, and the `reset role`, revoke, and checks right before `commit;`.
If the backend is merged first, the deploy health check still passes, but `GET /expenses`, `GET /expenses/{id}`, and the `/expenses/{id}/receipt` routes return 503 for every user until 003 is applied.
Images are deleted with their expense, and therefore with the account.

## Scheduled database health check

The `Supabase database health` GitHub Actions workflow checks database connectivity directly every eight hours, at 00:17, 08:17, and 16:17 UTC.
It makes one request per run, approximately 90 requests per 30-day month, with no retries.
It never calls AWS, reads expense data, or changes application data.
The public `check_database_health()` function only returns the integer `1` and runs with the caller's permissions.
Private-table grants and RLS policies are unchanged.

Setup:

1. In Supabase, confirm the selected project is `csci201-team3` (`klxskdrnvslhqrwmuiuu`), then run `database/health-check.sql` once in the SQL Editor.
   The SQL refuses to replace an existing function of the same name.
2. Copy this project's existing **publishable** key (`sb_publishable_...`) into the GitHub repository Actions secret `SUPABASE_HEALTH_KEY`.
   Do not use a secret key, legacy service-role key, database password, or personal access token.
3. After review and merge to `main`, open **Actions → Supabase database health → Run workflow** and verify the run passes.
   The automatic schedule only runs from the default branch; an open PR does not activate it.

The request has a 15-second timeout, refuses redirects, and accepts only HTTP 200 with JSON integer `1`.
The job fails if the secret is missing, the API is unavailable, or the response is unexpected.
Logs contain a short status message without credentials or response bodies.
To stop the checks, disable this workflow in GitHub Actions.

Supabase says a few daily database requests usually avoid Free-plan inactivity pausing, but this is not an availability guarantee ([policy](https://supabase.com/docs/guides/platform/free-project-pausing)).
GitHub schedules can be delayed or dropped and are automatically disabled in public repositories after 60 days without repository activity ([scheduling limitations](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)).
Check the workflow before a demo and re-enable it in GitHub Actions if necessary.
