import { AdminShell } from '@/components/Shells';

export const metadata = { title: 'Admin panel' };

export default function AdminLayout({ children }) {
  return <AdminShell>{children}</AdminShell>;
}
