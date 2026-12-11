import Link from 'next/link';
import Logo from '@/components/Logo';
import Icon from '@/components/Icon';
import InstallButton from '@/components/InstallButton';
import { BRAND } from '@/lib/brand';

const FEATURES = [
  { icon: 'target', title: '189 ballik DTM tizimi', text: "3 ta majburiy (1.1 ball) va 2 ta asosiy fan (3.1 va 2.1 ball) — haqiqiy DTM tartibida baholanadi." },
  { icon: 'image', title: 'Chizma va rasmli savollar', text: "Geometriya, fizika va boshqa fanlardagi chizmalar test vaqtida aniq ko'rinadi." },
  { icon: 'trend', title: "Shaxsiy tavsiyalar", text: "Test tugagach har bir fan bo'yicha zaif mavzular va 2 haftalik tayyorgarlik rejasi beriladi." },
  { icon: 'award', title: "Sertifikat — ball qo'shadi", text: "Sertifikatingiz foiziga mutanosib ball beriladi, 100% bo'lsa fandan to'liq ball va savol chiqmaydi." },
  { icon: 'phone', title: "Telefon va kompyuterda ilova", text: "Brauzerdan bir bosishda o'rnating — telefon va kompyuterda alohida ilova kabi ishlaydi." },
  { icon: 'shield', title: 'Nazorat ostida kirish', text: "Faqat admin ruxsat bergan o'quvchilar shaxsiy login va parol bilan test topshiradi." },
];

export default function Home() {
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Logo size={38} />
        <div className="flex items-center gap-2">
          <InstallButton className="btn-sm hidden sm:inline-flex" />
          <Link href="/aloqa" className="btn btn-ghost btn-sm">Aloqa</Link>
          <Link href="/login" className="btn btn-primary btn-sm sm:!px-5 sm:!py-2.5 sm:!text-sm">Kirish</Link>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-indigo-50 via-white to-violet-50" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-violet-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-40 h-80 w-80 rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-24">
          <div className="animate-fade-up">
            <span className="badge mb-4 bg-indigo-100 text-indigo-700">
              <Icon name="star" size={13} /> 11-sinf o'quvchilari uchun
            </span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Bilimingiz <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">o'lchovi</span> — DTM mock testlari
            </h1>
            <p className="mt-4 max-w-lg text-base text-slate-600 sm:text-lg">
              {BRAND.name} — haqiqiy DTM tartibida baholanadigan mock test platformasi. Natijangizni 189 ballik tizimda biling, kuchli va zaif tomonlaringizni aniqlang.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/login" className="btn btn-primary !px-6 !py-3 !text-base">
                <Icon name="play" size={16} /> Testni boshlash
              </Link>
              <InstallButton className="!px-6 !py-3 !text-base" />
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
              <Icon name="lock" size={15} /> Login va parolni o'qituvchingiz yoki administrator beradi.
            </p>
          </div>

          {/* Natija kartasi (bezak) */}
          <div className="relative mx-auto w-full max-w-sm animate-fade-up">
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-500">Mock test natijasi</span>
                <span className="badge bg-emerald-50 text-emerald-700">Yaxshi daraja</span>
              </div>
              <p className="text-5xl font-extrabold text-slate-900">156.4<span className="text-xl font-bold text-slate-400"> / 189</span></p>
              <div className="mt-5 space-y-3">
                {[
                  ['Matematika', 86, 'bg-emerald-500'],
                  ['Fizika', 72, 'bg-teal-500'],
                  ['Ona tili', 90, 'bg-emerald-500'],
                  ['Tarix', 58, 'bg-amber-500'],
                ].map(([n, v, c]) => (
                  <div key={n}>
                    <div className="mb-1 flex justify-between text-xs font-semibold text-slate-600"><span>{n}</span><span>{v}%</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${c}`} style={{ width: `${v}%` }} /></div>
                  </div>
                ))}
              </div>
              <div className="mt-5 rounded-xl bg-indigo-50 p-3 text-xs text-indigo-800">
                <b>Tavsiya:</b> Tarix fanini kuchaytiring — bu fandan eng ko'p ball yo'qotdingiz.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-center text-3xl font-extrabold tracking-tight text-slate-900">Nega {BRAND.name}?</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-slate-500">Tayyorgarlikni ixtiyoriy emas, o'lchanadigan va boshqariladigan jarayonga aylantiring.</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6 transition hover:-translate-y-0.5 hover:shadow-soft">
              <span className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
                <Icon name={f.icon} size={22} />
              </span>
              <h3 className="font-bold text-slate-900">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="rounded-3xl bg-gradient-to-r from-indigo-600 to-violet-700 p-8 text-center sm:p-12">
          <h2 className="text-2xl font-extrabold text-white sm:text-3xl">Birinchi mock testingizga tayyormisiz?</h2>
          <p className="mx-auto mt-2 max-w-md text-indigo-100">Berilgan login va parol bilan kiring va natijangizni biling.</p>
          <Link href="/login" className="btn mt-6 bg-white !px-7 !py-3 !text-base text-indigo-700 hover:bg-indigo-50">Tizimga kirish</Link>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-6 text-center text-sm text-slate-400">
        © {new Date().getFullYear()} {BRAND.name} · {BRAND.slogan}
      </footer>
    </div>
  );
}
