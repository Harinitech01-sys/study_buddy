import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getLocalReminders, saveLocalReminder } from '@/lib/data/local-db';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const reminders = getLocalReminders(user.id);
  return NextResponse.json({ reminders });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  const reminder = saveLocalReminder(user.id, body);
  return NextResponse.json({ reminder });
}
