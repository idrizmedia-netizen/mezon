import Link from 'next/link';
import Logo from '@/components/Logo';
import Icon from '@/components/Icon';
import ContactCards from '@/components/ContactCards';
import { getContact, hasContact } from '@/lib/contact';
import { getSession } from '@/lib/auth';

export const metadata = { title: 'Aloqa' };
export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const [c, session] = await Promise.all([getContact(), getSession()]);
  const back = session?.role === 'admin' ? '/admin' : session?.role === 'school' ? '/school' : session ? '/dashboard' : '/login';
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="border-b border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/"><Logo size={34} /></Link>
          <Link href={back} className="btn btn-ghost btn-sm"><Icon name="left" size={14} /> {session ? 'Panelga qaytish' : 'Kirish'}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{c.title}</h1>
        {c.intro && <p className="mb-6 mt-2 max-w-xl text-slate-600">{c.intro}</p>}
        {hasContact(c) ? (
          <ContactCards contact={c} />
        ) : (
          <div className="card p-8 text-center text-slate-500">Aloqa ma'lumotlari hali kiritilmagan.</div>
        )}
      </main>
    </div>
  );
}
