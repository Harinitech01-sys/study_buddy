import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getLocalSubjects, getLocalSubjectById, saveLocalSubject, deleteLocalSubject } from '@/lib/data/local-db';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (id) {
    const subject = getLocalSubjectById(user.id, id);
    return NextResponse.json({ subject });
  }

  const subjects = getLocalSubjects(user.id);
  return NextResponse.json({ subjects });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.name) return NextResponse.json({ error: 'Subject name is required' }, { status: 400 });
  const subject = saveLocalSubject(user.id, body.name, body.icon, body.color);
  return NextResponse.json({ subject });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Subject ID is required' }, { status: 400 });

  // 1. Delete in local JSON database
  deleteLocalSubject(user.id, id);

  // 2. Try Supabase deletion
  try {
    const supabase = await createClient();
    await supabase.from('subjects').delete().eq('id', id).eq('user_id', user.id);
  } catch {
    // ignore
  }

  return NextResponse.json({ success: true, id });
}

