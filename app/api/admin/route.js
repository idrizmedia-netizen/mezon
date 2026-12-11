import { db } from '@/lib/supabase';
import { route, readJson, ok, sbCheck } from '@/lib/route';
import { CONTACT_KEY, getContact, sanitizeContact } from '@/lib/contact';

export const dynamic = 'force-dynamic';

export const GET = route(async () => ok({ contact: await getContact() }), 'admin');

export const PUT = route(async (req) => {
  const contact = sanitizeContact(await readJson(req));
  const { error } = await db().from('settings').upsert({ key: CONTACT_KEY, value: JSON.stringify(contact) });
  sbCheck({ error });
  return ok({ contact });
}, 'admin');
