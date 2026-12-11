-- =====================================================================
--  MEZON — 1-yangilanish (qayta ishga tushirsa ham xavfsiz)
--  Supabase -> SQL Editor -> New query -> shu faylni to'liq joylab "Run"
--  Yangi kodni Vercel'ga joylashdan OLDIN bajaring.
-- =====================================================================

-- 1) Variantlarni muvozanatli aralashtirish: har bir savol uchun ko'rsatiladigan tartib
alter table attempt_items add column if not exists opt_order jsonb;

-- 2) Maktablar (maktab adminlari o'z o'quvchilarini boshqaradi)
create table if not exists schools (
  id            serial primary key,
  name          text not null unique,
  login         text not null unique,
  password_hash text not null,
  phone         text,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
alter table schools enable row level security;

alter table students add column if not exists school_id int references schools(id) on delete set null;
create index if not exists students_school_idx on students (school_id);

-- 3) Avvalgi alohida fayllardagi o'zgarishlar (agar bajarilmagan bo'lsa)
alter table attempts add column if not exists tab_switches int not null default 0;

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
