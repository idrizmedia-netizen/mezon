'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import Logo from './Logo';
import Icon from './Icon';
import InstallButton from './InstallButton';
import { api } from '@/lib/client';

async function logout(router) {
  try {
    await api('/api/auth/logout', { method: 'POST', body: {} });
  } catch {
    /* ignore */
  }
  router.replace('/login');
  router.refresh();
}

// ---------------------------------------------------------------- O'quvchi
export function StudentShell({ name, children }) {
  const path = usePathname();
  const router = useRouter();
  const links = [
    { href: '/dashboard', label: 'Bosh sahifa', icon: 'home' },
    { href: '/dashboard/certificates', label: 'Sertifikatlar', icon: 'award' },
    { href: '/aloqa', label: 'Aloqa', icon: 'phone' },
  ];
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard"><Logo size={34} /></Link>
          <nav className="hidden items-center gap-1 sm:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${path === l.href ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <Icon name={l.icon} size={16} /> {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <InstallButton className="btn-sm hidden md:inline-flex" />
            {name && <span className="hidden max-w-[160px] truncate text-sm font-medium text-slate-600 md:block">{name}</span>}
            <button onClick={() => logout(router)} className="btn btn-ghost btn-sm" aria-label="Chiqish">
              <Icon name="logout" size={16} /> <span className="hidden sm:inline">Chiqish</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5 pb-28 sm:pb-10">{children}</main>

      {/* Mobil pastki navigatsiya */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur sm:hidden safe-bottom">
        <div className="mx-auto grid max-w-md grid-cols-3">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${path === l.href ? 'text-indigo-600' : 'text-slate-500'}`}
            >
              <Icon name={l.icon} size={20} /> {l.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

// ---------------------------------------------------------------- Admin
const ADMIN_LINKS = [
  { href: '/admin', label: 'Boshqaruv paneli', short: 'Panel', icon: 'grid' },
  { href: '/admin/students', label: "O'quvchilar", short: "O'quvchilar", icon: 'users' },
  { href: '/admin/schools', label: 'Maktablar', short: 'Maktablar', icon: 'home' },
  { href: '/admin/questions', label: 'Savollar bazasi', short: 'Savollar', icon: 'file' },
  { href: '/admin/subjects', label: "Fan va yo'nalishlar", short: 'Fanlar', icon: 'layers' },
  { href: '/admin/certificates', label: 'Sertifikatlar', short: 'Sertifikat', icon: 'award' },
  { href: '/admin/appeals', label: "E'tirozlar", short: "E'tiroz", icon: 'alert' },
  { href: '/admin/analytics', label: 'Statistika', short: 'Statistika', icon: 'trend' },
  { href: '/admin/contact', label: 'Aloqa', short: 'Aloqa', icon: 'phone' },
];

export function AdminShell({ children }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const active = (href) => (href === '/admin' ? path === '/admin' : path.startsWith(href));

  const Nav = ({ onClick }) => (
    <nav className="flex flex-col gap-1">
      {ADMIN_LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          onClick={onClick}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${active(l.href) ? 'bg-white/15 text-white' : 'text-indigo-100 hover:bg-white/10'}`}
        >
          <Icon name={l.icon} size={18} /> {l.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop yon panel */}
      <aside className="no-print sticky top-0 hidden h-dvh flex-col justify-between bg-gradient-to-b from-indigo-700 via-indigo-800 to-violet-900 p-5 lg:flex">
        <div className="space-y-8">
          <Link href="/admin"><Logo light showTagline size={40} /></Link>
          <Nav />
        </div>
        <div className="space-y-3">
          <InstallButton className="w-full !border-white/20 !bg-white/10 !text-white hover:!bg-white/20" />
          <div className="rounded-xl bg-white/10 px-3.5 py-3 text-xs text-indigo-100">
            <p className="font-semibold text-white">Bosh admin</p>
            <p className="truncate">idrizmedia@gmail.com</p>
          </div>
          <button onClick={() => logout(router)} className="btn w-full bg-white/10 text-white hover:bg-white/20">
            <Icon name="logout" size={16} /> Chiqish
          </button>
        </div>
      </aside>

      {/* Mobil yuqori panel */}
      <div className="no-print sticky top-0 z-30 flex items-center justify-between bg-gradient-to-r from-indigo-700 to-violet-700 px-4 py-3 lg:hidden">
        <Link href="/admin"><Logo light size={32} /></Link>
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-white hover:bg-white/10" aria-label="Menyu">
          <Icon name="menu" size={22} />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-slate-900/50" />
          <div className="absolute right-0 top-0 flex h-full w-72 animate-fade-up flex-col justify-between bg-gradient-to-b from-indigo-700 to-violet-900 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <Logo light size={34} />
                <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-white hover:bg-white/10"><Icon name="x" /></button>
              </div>
              <Nav onClick={() => setOpen(false)} />
            </div>
            <div className="space-y-3 safe-bottom">
              <InstallButton className="w-full !border-white/20 !bg-white/10 !text-white" />
              <button onClick={() => logout(router)} className="btn w-full bg-white/10 text-white hover:bg-white/20">
                <Icon name="logout" size={16} /> Chiqish
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

// ---------------------------------------------------------------- Maktab admini
export function SchoolShell({ name, children }) {
  const router = useRouter();
  return (
    <div className="min-h-dvh">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/school"><Logo size={34} /></Link>
          <div className="flex items-center gap-2">
            <InstallButton className="btn-sm hidden md:inline-flex" />
            <Link href="/aloqa" className="btn btn-ghost btn-sm"><Icon name="phone" size={16} /> <span className="hidden sm:inline">Aloqa</span></Link>
            <div className="hidden text-right sm:block">
              <p className="max-w-[220px] truncate text-sm font-bold text-slate-800">{name}</p>
              <p className="text-[11px] text-slate-400">Maktab paneli</p>
            </div>
            <button onClick={() => logout(router)} className="btn btn-ghost btn-sm" aria-label="Chiqish">
              <Icon name="logout" size={16} /> <span className="hidden sm:inline">Chiqish</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5 pb-10">{children}</main>
    </div>
  );
}
