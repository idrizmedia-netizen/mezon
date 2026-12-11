import { NextResponse } from 'next/server';
import { getContact } from '@/lib/contact';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ contact: await getContact() });
}
