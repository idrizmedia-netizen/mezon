import StudentDetail from '@/components/StudentDetail';

export default function Page({ params }) {
  return <StudentDetail id={params.id} base="/school" />;
}
