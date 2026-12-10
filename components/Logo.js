import { useId } from 'react';
import { BRAND } from '@/lib/brand';

export function LogoMark({ size = 36, className = '' }) {
  // Sahifada bir nechta logo bo'lsa, gradient id'lari to'qnashmasligi uchun noyob id
  const gid = `mz-g-${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4f46e5" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gid})`} />
      <path d="M15 46V21l17 17 17-17v25" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="14" r="4" fill="#fbbf24" />
    </svg>
  );
}

export default function Logo({ size = 36, showTagline = false, light = false, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className="leading-tight">
        <span className={`block text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>
          {BRAND.name}
        </span>
        {showTagline && (
          <span className={`block text-[11px] font-medium ${light ? 'text-indigo-100' : 'text-slate-500'}`}>
            {BRAND.tagline}
          </span>
        )}
      </span>
    </span>
  );
}
