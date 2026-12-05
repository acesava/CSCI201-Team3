-- Run once as a database administrator who can SET ROLE to the existing Lambda login.
-- CREATE SCHEMA deliberately fails if there is already a team3_app installation.
begin;

create schema team3_app authorization csci201_lambda_app;
set local role csci201_lambda_app;
revoke all privileges on schema team3_app from public, anon, authenticated, service_role;

create table team3_app.users (
    user_id uuid primary key,
    email text not null,
    display_name text not null,
    password_hash text not null,
    expense_notifications boolean not null default true,
    monthly_summary_email boolean not null default false,
    currency text not null default 'USD',
    created_at timestamptz not null default now()
);
create unique index users_email_key on team3_app.users (lower(email));

-- Only a SHA-256 hash of each bearer token is stored, so a database leak cannot replay sessions.
create table team3_app.sessions (
    token_hash text primary key,
    user_id uuid not null references team3_app.users (user_id) on delete cascade,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null
);
create index sessions_user_idx on team3_app.sessions (user_id);

-- The account holder's people. Exactly one row per owner has is_self = true.
-- Archived participants keep their history but are hidden from pickers.
create table team3_app.participants (
    participant_id uuid primary key,
    owner_id uuid not null references team3_app.users (user_id) on delete cascade,
    display_name text not null,
    phone_e164 text check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
    is_self boolean not null default false,
    archived boolean not null default false,
    created_at timestamptz not null default now()
);
create index participants_owner_idx on team3_app.participants (owner_id);
create unique index participants_one_self on team3_app.participants (owner_id) where is_self;

create table team3_app.expenses (
    expense_id uuid primary key,
    owner_id uuid not null references team3_app.users (user_id) on delete cascade,
    description text not null,
    category text not null,
    expense_date date not null,
    amount_cents bigint not null check (amount_cents > 0),
    tax_cents bigint not null default 0 check (tax_cents >= 0),
    tip_cents bigint not null default 0 check (tip_cents >= 0),
    entry_method text not null check (entry_method in ('manual', 'receipt')),
    split_method text not null check (split_method in ('equal', 'custom', 'itemized')),
    notes text,
    created_at timestamptz not null default now()
);
create index expenses_owner_date_idx on team3_app.expenses (owner_id, expense_date desc);

create table team3_app.expense_items (
    item_id uuid primary key,
    expense_id uuid not null references team3_app.expenses (expense_id) on delete cascade,
    position integer not null,
    name text not null,
    quantity integer not null check (quantity > 0),
    total_cents bigint not null check (total_cents >= 0)
);
create index expense_items_expense_idx on team3_app.expense_items (expense_id);

create table team3_app.item_allocations (
    item_id uuid not null references team3_app.expense_items (item_id) on delete cascade,
    participant_id uuid not null references team3_app.participants (participant_id) on delete cascade,
    amount_cents bigint not null check (amount_cents >= 0),
    primary key (item_id, participant_id)
);

create table team3_app.expense_payments (
    expense_id uuid not null references team3_app.expenses (expense_id) on delete cascade,
    participant_id uuid not null references team3_app.participants (participant_id) on delete cascade,
    amount_cents bigint not null check (amount_cents > 0),
    primary key (expense_id, participant_id)
);

create table team3_app.expense_shares (
    expense_id uuid not null references team3_app.expenses (expense_id) on delete cascade,
    participant_id uuid not null references team3_app.participants (participant_id) on delete cascade,
    amount_cents bigint not null check (amount_cents >= 0),
    primary key (expense_id, participant_id)
);
create index expense_shares_participant_idx on team3_app.expense_shares (participant_id);

-- Payments made outside the app (Venmo, Zelle, cash). Only confirmed rows change balances.
create table team3_app.settlements (
    settlement_id uuid primary key,
    owner_id uuid not null references team3_app.users (user_id) on delete cascade,
    from_participant_id uuid not null references team3_app.participants (participant_id) on delete cascade,
    to_participant_id uuid not null references team3_app.participants (participant_id) on delete cascade,
    amount_cents bigint not null check (amount_cents > 0),
    settled_on date not null,
    method text,
    note text,
    status text not null check (status in ('pending', 'confirmed', 'rejected')),
    created_at timestamptz not null default now(),
    confirmed_at timestamptz,
    check (from_participant_id <> to_participant_id)
);
create index settlements_owner_idx on team3_app.settlements (owner_id, created_at desc);

create table team3_app.monthly_summaries (
    summary_id uuid primary key,
    user_id uuid not null references team3_app.users (user_id) on delete cascade,
    month date not null,
    stats_fingerprint text not null,
    summary text not null,
    created_at timestamptz not null default now(),
    unique (user_id, month)
);

-- Per-user daily limits for paid or expensive operations (OCR, Gemini, SMS).
create table team3_app.usage_counters (
    user_id uuid not null references team3_app.users (user_id) on delete cascade,
    operation text not null,
    day date not null,
    used integer not null,
    primary key (user_id, operation, day)
);

-- Lambda owns these tables. Web roles have no policies or grants to private application data.
do $$
declare t text;
begin
    foreach t in array array['users', 'sessions', 'participants', 'expenses', 'expense_items',
            'item_allocations', 'expense_payments', 'expense_shares', 'settlements',
            'monthly_summaries', 'usage_counters'] loop
        execute format('alter table team3_app.%I enable row level security', t);
    end loop;
end $$;

revoke all privileges on all tables in schema team3_app from public, anon, authenticated, service_role;

commit;
