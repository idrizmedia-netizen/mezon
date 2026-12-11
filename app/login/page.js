'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Logo from '@/components/Logo';
import Icon from '@/components/Icon';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/client';
import { BRAND } from '@/lib/brand';

function LoginForm() {
  const sp = useSearchParams();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const r = await api('/api/auth/login', { method: 'POST', body: { login, password } });
      const next = sp.get('next');
      const safeNext = next && next.startsWith('/') && !next.startsWith('//') && (r.role === 'admin' ? next.startsWith('/admin') : r.role === 'school' ? next.startsWith('/school') : !next.startsWith('/admin') && !next.startsWith('/school')) ? next : null;
      window.location.href = safeNext || r.redirect;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label" htmlFor="login">Login</label>
        <input
          id="login"
          className="input"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Login"
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          required
        />
      </div>
      <div>
        <label className="label" htmlFor="password">Parol</label>
        <div className="relative">
          <input
            id="password"
            className="input pr-11"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Parol"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-600" aria-label="Parolni ko'rsatish">
            <Icon name={show ? 'eyeoff' : 'eye'} size={18} />
          </button>
        </div>
      </div>
      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-700" role="alert">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}
      <button className="btn btn-primary w-full !py-3 !text-base" disabled={busy}>
        {busy ? <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" /> : <Icon name="key" size={16} />} Kirish
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-800 to-violet-900 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-violet-400/20 blur-3xl" />
        <Logo light size={44} showTagline />
        <div className="relative">
          <h2 className="text-4xl font-extrabold leading-tight text-white">{BRAND.slogan}</h2>
          <p className="mt-3 max-w-md text-indigo-100">Haqiqiy DTM tartibidagi mock testlar, aniq 189 ballik hisob va har bir o'quvchiga shaxsiy tavsiyalar.</p>
        </div>
        <p className="relative text-sm text-indigo-200">© {new Date().getFullYear()} {BRAND.name}</p>
      </div>

      <div className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 inline-block lg:hidden"><Logo size={40} /></Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tizimga kirish</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">Administrator bergan login va parolni kiriting.</p>
          <Suspense fallback={<div className="py-10 text-center"><Spinner /></div>}>
            <LoginForm />
          </Suspense>
          <p className="mt-6 text-center text-xs text-slate-400">Login-parolni unutgan bo'lsangiz, administratorga murojaat qiling. <Link href="/aloqa" className="font-semibold text-indigo-600 hover:underline">Aloqa</Link></p>
        </div>
      </div>
    </div>
  );
}
