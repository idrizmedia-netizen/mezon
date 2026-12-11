import { SchoolShell } from '@/components/Shells';
import { getSession } from '@/lib/auth';

export const metadata = { title: 'Maktab paneli' };
export const dynamic = 'force-dynamic';

export default async function SchoolLayout({ children }) {
  const session = await getSession();
  return <SchoolShell name={session?.name || ''}>{children}</SchoolShell>;
}
