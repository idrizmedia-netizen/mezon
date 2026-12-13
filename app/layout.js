import './globals.css';
import { BRAND } from '@/lib/brand';
import Toaster from '@/components/Toaster';
import SwRegister from '@/components/SwRegister';

export const metadata = {
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: "11-sinf o'quvchilari uchun DTM tartibidagi mock testlar: 189 ballik baholash, statistika va shaxsiy tavsiyalar.",
  applicationName: BRAND.name,
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/pwa-icon/180' },
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport = {
  themeColor: '#4f46e5',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="uz">
      <head>
        {process.env.NEXT_PUBLIC_SUPABASE_URL && <link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL} crossOrigin="" />}
      </head>
      <body>
        {children}
        <Toaster />
        <SwRegister />
      </body>
    </html>
  );
}
