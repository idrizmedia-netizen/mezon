create table if not exists appeals (
  id              uuid primary key default gen_random_uuid(),
  attempt_item_id uuid not null unique references attempt_items(id) on delete cascade,
  question_id     uuid,
  student_id      uuid not null references students(id) on delete cascade,
  text            text not null,
  status          text not null default 'new',
  created_at      timestamptz not null default now()
);
alter table appeals enable row level security;
