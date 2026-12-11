import StudentsManager from '@/components/StudentsManager';

export default function SchoolHome() {
  return <StudentsManager base="/school" isAdmin={false} />;
}
