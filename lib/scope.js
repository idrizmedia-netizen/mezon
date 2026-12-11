import { db } from './supabase';
import { must } from './route';

export const isSchool = (session) => session?.role === 'school';

// Maktab admini bo'lsa — faqat o'z maktabi o'quvchilari
export function scopeStudents(query, session) {
  return isSchool(session) ? query.eq('school_id', session.schid) : query;
}

// O'quvchiga kirish huquqini tekshiradi (admin — hammasiga, maktab — faqat o'ziga)
export async function assertStudentAccess(id, session) {
  const { data } = await db().from('students').select('id,school_id').eq('id', id).maybeSingle();
  must(data && (!isSchool(session) || data.school_id === session.schid), 404, "O'quvchi topilmadi");
  return data;
}
