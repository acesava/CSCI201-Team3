-- Run once as a database administrator who can SET ROLE to the existing Lambda login (see database/README.md).
begin;

set local role csci201_lambda_app;

-- One stored receipt photo per expense, downscaled JPEG. Deleted with its expense.
create table team3_app.receipt_images (
    expense_id uuid primary key references team3_app.expenses (expense_id) on delete cascade,
    content_type text not null check (content_type in ('image/jpeg', 'image/png')),
    image bytea not null,
    byte_size integer not null check (byte_size > 0 and byte_size <= 4194304),
    created_at timestamptz not null default now()
);

-- Lambda owns this table. Web roles have no policies or grants to private application data.
alter table team3_app.receipt_images enable row level security;
revoke all privileges on team3_app.receipt_images from public, anon, authenticated, service_role;

commit;
