-- Sertifikat qaysi blok uchun yuborilgani: a1 = 1-asosiy fan, a2 = 2-asosiy fan, m = majburiy fan
alter table certificates add column if not exists block text check (block in ('a1','a2','m'));
