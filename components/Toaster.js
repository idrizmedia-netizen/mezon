'use client';
import { useEffect, useState } from 'react';
import Icon from './Icon';

export function toast(message, type = 'info') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('mezon-toast', { detail: { message, type, id: Math.random() } }));
}

const STYLE = {
  info: 'bg-slate-900 text-white',
  success: 'bg-emerald-600 text-white',
  error: 'bg-rose-600 text-white',
};

export default function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const onToast = (e) => {
      const t = e.detail;
      setItems((list) => [...list.slice(-3), t]);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== t.id)), t.type === 'error' ? 6000 : 3500);
    };
    window.addEventListener('mezon-toast', onToast);
    return () => window.removeEventListener('mezon-toast', onToast);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 safe-bottom">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex max-w-md animate-fade-up items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${STYLE[t.type] || STYLE.info}`}
        >
          <Icon name={t.type === 'error' ? 'alert' : t.type === 'success' ? 'check' : 'info'} size={18} className="mt-0.5 shrink-0" />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
