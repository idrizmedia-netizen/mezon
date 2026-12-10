import { getSession } from '@/lib/auth';
import { StudentShell } from '@/components/Shells';

export const metadata = { title: 'Shaxsiy kabinet' };

export default async function DashboardLayout({ children }) {
  const session = await getSession();
  return <StudentShell name={session?.name}>{children}</StudentShell>;
}
