# Mezon — DTM mock test platformasi

11-sinf o'quvchilari uchun DTM tartibida mock testlar: 3 ta majburiy + 2 ta asosiy fan, **189 ballik** baholash, sertifikat bo'yicha ball, statistika va shaxsiy tavsiyalar. Veb-sayt sifatida ishlaydi va telefon hamda kompyuterga **ilova** (PWA) sifatida o'rnatiladi.

**Texnologiyalar:** Next.js 14 (App Router) · Tailwind CSS · Supabase (Postgres + Storage) · Vercel

## Imkoniyatlar

| Kim | Nima qila oladi |
| --- | --- |
| **Bosh admin** (`idrizmedia@gmail.com`) | O'quvchilarga login/parol yaratadi, nechta o'quvchiga testga ruxsat berishni o'zi belgilaydi, savollarni fayldan (Word/Excel/TXT) yoki qo'lda yuklaydi, fan va yo'nalishlarni boshqaradi, sertifikatlarni tasdiqlaydi, statistikani ko'radi |
| **O'quvchi** | Admin bergan login-parol bilan kiradi, ruxsat bo'lsa yo'nalish yoki fanlar bloki bo'yicha test topshiradi, natija va tavsiyalarni oladi, sertifikat yuklaydi |

### Baholash (DTM tartibi)

| Blok | Savollar | Bir savol | Maksimum |
| --- | --- | --- | --- |
| 3 ta majburiy fan (har biri) | 10 | 1.1 ball | 11.0 (jami 33) |
| 1-asosiy fan | 30 | 3.1 ball | 93 |
| 2-asosiy fan | 30 | 2.1 ball | 63 |
| **Jami** | **90** | | **189** |

### Sertifikat qoidasi

- O'quvchi fan bo'yicha sertifikat va undagi foizni yuklaydi, **admin tasdiqlaydi**.
- Tasdiqlangan foiz fan maksimal ballining shu ulushiga teng ball beradi (masalan, 80% × 63 = 50.4).
- Foiz **100%** ga (sozlamada o'zgartiriladi) yetsa — fandan **to'liq ball** beriladi va shu fandan **savollar chiqmaydi** (majburiy va asosiy fanlar uchun bir xil).
- 100% dan past bo'lsa, savollar chiqadi va fan balli sifatida **test balli va sertifikat balidan kattasi** olinadi.

## 1. Supabase'ni sozlash (bepul)

1. https://supabase.com da yangi loyiha yarating.
2. **SQL Editor → New query** ga `supabase/schema.sql` faylining butun mazmunini joylab **Run** bosing. U jadvallarni, rasm uchun `media` bucket'ini, boshlang'ich fanlar va yo'nalishlarni yaratadi.
3. **Project Settings → API** dan oling: `Project URL`, `anon public` kalit va `service_role` kalit.

> `service_role` kalitni hech qachon GitHub'ga yuklamang va brauzer kodiga qo'shmang. Faqat Vercel muhit o'zgaruvchisida saqlanadi.

> **Yangilanish (1-versiya dan o'tayotganlar uchun):** kodni joylashdan OLDIN Supabase → SQL Editor'da `supabase/update-1.sql` ni bir marta ishga tushiring.

## Yangi imkoniyatlar (1-yangilanish)

- **O'quvchi sahifasi** (jadvaldagi "ko'z" tugmasi): natijalar tarixi, fanlar bo'yicha o'zlashtirish, sertifikatlar, tahrirlash, yangi parol.
- **Qayta urinishga ruxsat:** jadvaldagi har bir qatorda va ommaviy tanlashda "Qayta urinish (+1)" — urinishlar soniga 1 ta qo'shadi va testga ruxsatni yoqadi.
- **Sertifikat ballini hisoblash:** admin oynasida sertifikat 1-asosiy (93), 2-asosiy (63) va majburiy (11) fan bloklarida necha ball berishi ko'rinadi; ballni yoki foizni kiritsangiz, ikkinchisi avtomatik hisoblanadi.
- **PDF hisobot:** rangli diagrammalar (ball taqsimoti, darajalar, fanlar, maktablar) va reyting jadvali.
- **Variantlar:** har bir testda to'g'ri javob harflari A/B/C/D bo'yicha teng taqsimlanadi, ketma-ket 3 ta bir xil harf kelmaydi; "Hammasi to'g'ri" kabi variantlar oxirida qoladi. Qayta urinishda avval ko'rilmagan savollar tanlanadi.
- **Maktablar:** admin "Maktablar" bo'limida maktab qo'shadi (login/parol beriladi). Maktab admini `/login` orqali kirib, faqat o'z o'quvchilarini qo'shadi, ruxsat/qayta urinish beradi, Excel/PDF hisobot oladi.

## AI maslahatchi (bepul, ixtiyoriy)

Natija sahifasida o'quvchi "AI tavsiya olish" tugmasini bosib, fanlari, xatolari va zaif mavzulari bo'yicha shaxsiy o'quv rejasini oladi.
Yoqish: https://aistudio.google.com/apikey dan bepul kalit oling va Vercel → Settings → Environment Variables ga `AI_API_KEY` sifatida qo'shing, so'ng qayta deploy qiling.
Kalit qo'yilmasa, AI bloki ko'rinmaydi. Har bir urinish uchun tavsiya bir marta yaratilib saqlanadi. AI'ga o'quvchining ismi yuborilmaydi, faqat ballar va mavzular.
Boshqa provayder (Groq, OpenRouter) uchun `env.example` dagi `AI_BASE_URL` va `AI_MODEL` o'zgartiriladi.

## 2. GitHub'ga yuklash

```bash
cd mezon
git init
git add .
git commit -m "Mezon: birinchi versiya"
git branch -M main
git remote add origin https://github.com/<sizning-nomingiz>/mezon.git
git push -u origin main
```

`.env` fayllari `.gitignore` da, shuning uchun maxfiy kalitlar yuklanmaydi.

## 3. Vercel'ga joylash

1. https://vercel.com → **Add New → Project** → GitHub'dagi `mezon` repozitoriyasini tanlang.
2. **Environment Variables** bo'limiga qo'shing:

| Nomi | Qiymati |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon kaliti |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role kaliti |
| `AUTH_SECRET` | Kamida 32 belgili tasodifiy matn (`openssl rand -base64 48`) |
| `ADMIN_EMAIL` | `idrizmedia@gmail.com` |
| `ADMIN_PASSWORD` | O'zingiz tanlagan kuchli admin paroli |

3. **Deploy** bosing. Tayyor bo'lgach `https://<loyiha>.vercel.app` manzilida sayt ishlaydi.
4. Admin sifatida `/login` sahifasida `idrizmedia@gmail.com` va `ADMIN_PASSWORD` bilan kiring.

Admin parolini almashtirish: Vercel'da `ADMIN_PASSWORD` ni o'zgartirib, qayta deploy qiling.

## 4. Ishni boshlash tartibi

1. **Fan va yo'nalishlar** — kerak bo'lsa fan va yo'nalish qo'shing/o'zgartiring.
2. **Savollar bazasi → Fayldan yuklash** — fanni tanlab, Word/Excel/TXT faylini yuklang. Avval ko'rib chiqish oynasi chiqadi, xato qatorlar belgilanadi. Har bir fan uchun kamida: majburiy fanlarga **10 ta**, asosiy fanlarga **30 ta** savol kerak (ko'proq bo'lsa, har bir o'quvchiga tasodifiy tanlanadi).
3. **O'quvchilar → O'quvchi qo'shish** — login/parol avtomatik yaratiladi, bir marta ko'rsatiladi (nusxa olish, CSV, chop etish mumkin).
4. Ruxsat berish — jadvaldagi tumblerni yoqing yoki bir nechtasini belgilab **Ruxsat berish** bosing. Ruxsat berilmagan o'quvchi test boshlay olmaydi.

## Savollar fayli formati

**Word (.docx) yoki .txt:**

```
1. Uchburchak burchaklari yig'indisi necha gradus?
A) 90
B) 180
C) 270
D) 360
Javob: B
Izoh: Har qanday uchburchakda 180°.
Mavzu: Geometriya
```

- To'g'ri javob `Javob: B` qatorida beriladi (yoki to'g'ri variant boshiga `*` qo'yiladi, yoki Word'da qalin yoziladi).
- **Chizmalar:** rasmni (PNG/JPG) savol matni yoniga qo'ying — avtomatik yuklanadi va test vaqtida ko'rsatiladi. Variant ichidagi rasm ham ishlaydi. Word'ning EMF/WMF formatidagi rasmlari va formula muharriri (tenglama) o'qilmaydi — ularni PNG rasm qilib qo'ying.
- Daraja va indeks: `x^{2}`, `H_{2}O`.

**Excel (.xlsx):** ustunlar — `Savol`, `A`, `B`, `C`, `D`, `To'g'ri javob`, `Izoh`, `Mavzu`. Rasmni tegishli katakka joylashtiring. Namunani **Fayldan yuklash** oynasidan yuklab olishingiz mumkin.

## Ilova sifatida o'rnatish

- **Kompyuter (Chrome/Edge):** manzil satridagi o'rnatish belgisi yoki saytdagi **Ilovani o'rnatish** tugmasi.
- **Android (Chrome):** menyu → **Ilovani o'rnatish**.
- **iPhone (Safari):** Ulashish → **Bosh ekranga qo'shish**.

## Lokal ishga tushirish

```bash
cp .env.example .env.local   # qiymatlarni to'ldiring
npm install
npm run dev                  # http://localhost:3000
```

## Xavfsizlik

- Parollar `bcrypt` bilan shifrlanadi; admin paroli faqat server muhit o'zgaruvchisida.
- Sessiya `httpOnly` cookie (JWT) orqali; admin va o'quvchi yo'llari middleware bilan himoyalangan.
- To'g'ri javoblar test davomida brauzerga **yuborilmaydi** — natija faqat serverda hisoblanadi.
- Test vaqti server tomonda nazorat qilinadi: vaqt tugagach javoblar qabul qilinmaydi.
- Bazadagi jadvallarda RLS yoqilgan, ma'lumotga faqat server orqali kiriladi.
- Kirishda urinishlar cheklangan (10 daqiqada 8 ta noto'g'ri urinish).

## Cheklovlar

- Vercel'da serverless muhit bo'lgani uchun kirish urinishlari cheklovi har bir server nusxasi ichida ishlaydi.
- Sertifikat fayllari ochiq havola bilan saqlanadi (havolani bilmagan kishi topa olmaydi, lekin havola bilgan har kim ochadi).
