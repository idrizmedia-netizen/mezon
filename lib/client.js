'use client';
import { useCallback, useEffect, useState } from 'react';

export async function api(url, opts = {}) {
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store',
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* bo'sh javob */
  }
  if (res.status === 401 && !url.startsWith('/api/auth')) {
    if (typeof window !== 'undefined') window.location.href = '/login';
    throw new Error('Sessiya tugadi. Qaytadan kiring.');
  }
  if (!res.ok) throw new Error(data?.error || `Xatolik (${res.status})`);
  return data;
}

export function useFetch(url) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (silent) => {
      if (!url) return;
      if (!silent) setLoading(true);
      try {
        setData(await api(url));
        setError('');
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    },
    [url]
  );

  useEffect(() => {
    load();
  }, [load]);

  return { data, error, loading, reload: () => load(true), setData };
}

export function fmtScore(tenths) {
  if (tenths === null || tenths === undefined) return '—';
  return (tenths / 10).toFixed(1);
}

export function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('uz-UZ', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fmtDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} daq ${String(s).padStart(2, '0')} soniya`;
}
