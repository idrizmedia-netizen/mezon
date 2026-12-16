-- =====================================================================
--  MEZON — ma'lumotlar bazasi sxemasi
--  Supabase -> SQL Editor -> New query -> shu faylni to'liq joylab "Run"
--  Qayta ishga tushirsa ham xavfsiz (mavjud ma'lumotlarni o'chirmaydi).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Fanlar ----------
create table if not exists subjects (
  id         serial primary key,
  name       text not null,
  kind       text not null check (kind in ('mandatory', 'main')),  -- majburiy | asosiy
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, kind)
);

-- ---------- Ta'lim yo'nalishlari (2 ta asosiy fan blokiga bog'langan) ----------
create table if not exists directions (
  id          serial primary key,
  name        text not null unique,
  subject1_id int not null references subjects(id) on delete restrict,  -- 1-asosiy fan (3.1 ball)
  subject2_id int not null references subjects(id) on delete restrict,  -- 2-asosiy fan (2.1 ball)
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- O'quvchilar (admin tomonidan yaratiladi) ----------
create table if not exists students (
  id            uuid primary key default gen_random_uuid(),
  full_name     text not null,
  login         text not null unique,
  password_hash text not null,
  phone         text,
  school        text,
  grade         text not null default '11',
  allowed       boolean not null default false,   -- testga ruxsat
  max_attempts  int not null default 1,           -- nechta marta topshira oladi
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------- Savollar ----------
create table if not exists questions (
  id          uuid primary key default gen_random_uuid(),
  subject_id  int not null references subjects(id) on delete cascade,
  text        text not null default '',
  images      jsonb not null default '[]'::jsonb,      -- savoldagi chizma/rasm URL'lari
  options     jsonb not null,                          -- [{ "text": "...", "image": null }]
  correct     int not null,                            -- to'g'ri variant indeksi (0 = A)
  explanation text,
  topic       text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists questions_subject_idx on questions (subject_id, active);

-- ---------- Sertifikatlar ----------
create table if not exists certificates (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references students(id) on delete cascade,
  subject_name text not null,
  percent      numeric not null check (percent >= 0 and percent <= 100),
  file_url     text not null,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note         text,
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz
);
create index if not exists certificates_student_idx on certificates (student_id);

-- ---------- Test urinishlari ----------
create table if not exists attempts (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references students(id) on delete cascade,
  direction_id    int references directions(id) on delete set null,
  plan            jsonb not null,                       -- fanlar, savol soni, ball koeffitsiyenti, sertifikat
  status          text not null default 'in_progress' check (status in ('in_progress', 'finished')),
  started_at      timestamptz not null default now(),
  ends_at         timestamptz not null,
  finished_at     timestamptz,
  total_tenths    int,                                  -- umumiy ball * 10 (189 ball = 1890)
  result          jsonb,
  recommendations jsonb
);
create index if not exists attempts_student_idx on attempts (student_id, started_at desc);
create index if not exists attempts_status_idx on attempts (status, finished_at desc);

create table if not exists attempt_items (
  id          uuid primary key default gen_random_uuid(),
  attempt_id  uuid not null references attempts(id) on delete cascade,
  position    int not null,
  slot        text not null,                            -- m1,m2,m3 (majburiy), a1,a2 (asosiy)
  subject_id  int,
  question_id uuid,                                     -- FK yo'q: savol o'chirilsa ham natija saqlanadi
  correct     int not null,
  topic       text,
  answer      int
);
create index if not exists attempt_items_attempt_idx on attempt_items (attempt_id, position);

-- ---------- Sozlamalar ----------
create table if not exists settings (
  key   text primary key,
  value text not null
);
insert into settings (key, value) values
  ('cert_full_threshold', '100'),   -- sertifikat foizi shu qiymatga yetsa, fan bo'yicha to'liq ball beriladi
  ('minutes_per_question', '2')     -- 90 ta savol = 180 daqiqa
on conflict (key) do nothing;

-- ---------- Xavfsizlik: barcha jadvallarda RLS yoqilgan, siyosat yo'q ----------
-- (ma'lumotlarga faqat server — service_role kaliti orqali kiriladi)
alter table subjects      enable row level security;
alter table directions    enable row level security;
alter table students      enable row level security;
alter table questions     enable row level security;
alter table certificates  enable row level security;
alter table attempts      enable row level security;
alter table attempt_items enable row level security;
alter table settings      enable row level security;

-- ---------- Rasm / sertifikat fayllari uchun ochiq bucket ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media', 'media', true, 10485760,
  array['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------- Boshlang'ich fanlar ----------
insert into subjects (name, kind) values
  ('Ona tili', 'mandatory'),
  ('Matematika', 'mandatory'),
  ('O''zbekiston tarixi', 'mandatory'),
  ('Matematika', 'main'),
  ('Fizika', 'main'),
  ('Kimyo', 'main'),
  ('Biologiya', 'main'),
  ('Ona tili va adabiyot', 'main'),
  ('Ingliz tili', 'main'),
  ('Rus tili', 'main'),
  ('Tarix', 'main'),
  ('Geografiya', 'main'),
  ('Huquq', 'main')
on conflict (name, kind) do nothing;

-- ---------- Boshlang'ich yo'nalishlar ----------
insert into directions (name, subject1_id, subject2_id)
select d.name,
       (select id from subjects where name = d.s1 and kind = 'main'),
       (select id from subjects where name = d.s2 and kind = 'main')
from (values
  ('Texnika va muhandislik (Matematika + Fizika)', 'Matematika', 'Fizika'),
  ('Axborot texnologiyalari (Matematika + Ingliz tili)', 'Matematika', 'Ingliz tili'),
  ('Iqtisodiyot (Matematika + Geografiya)', 'Matematika', 'Geografiya'),
  ('Tibbiyot (Biologiya + Kimyo)', 'Biologiya', 'Kimyo'),
  ('Kimyo va farmatsevtika (Kimyo + Biologiya)', 'Kimyo', 'Biologiya'),
  ('Filologiya (Ona tili va adabiyot + Tarix)', 'Ona tili va adabiyot', 'Tarix'),
  ('Xorijiy tillar (Ingliz tili + Ona tili va adabiyot)', 'Ingliz tili', 'Ona tili va adabiyot'),
  ('Huquqshunoslik (Huquq + Tarix)', 'Huquq', 'Tarix'),
  ('Tarix va ijtimoiy fanlar (Tarix + Geografiya)', 'Tarix', 'Geografiya')
) as d(name, s1, s2)
on conflict (name) do nothing;

-- ---------- 1-yangilanish (supabase/update-1.sql bilan bir xil) ----------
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
-- Sertifikat qaysi blok uchun yuborilgani: a1 = 1-asosiy fan, a2 = 2-asosiy fan, m = majburiy fan
alter table certificates add column if not exists block text check (block in ('a1','a2','m'));
