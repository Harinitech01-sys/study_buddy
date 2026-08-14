import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getLocalChapters, getLocalChapterById, saveLocalChapter, deleteLocalChapter } from '@/lib/data/local-db';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get('subjectId') || undefined;
  const id = searchParams.get('id');

  if (id) {
    const chapter = getLocalChapterById(user.id, id);
    return NextResponse.json({ chapter });
  }

  const chapters = getLocalChapters(user.id, subjectId);
  return NextResponse.json({ chapters });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.name || !body.subjectId) {
    return NextResponse.json({ error: 'Name and subjectId are required' }, { status: 400 });
  }
  const chapter = saveLocalChapter(user.id, body.subjectId, body.name);
  return NextResponse.json({ chapter });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Chapter ID is required' }, { status: 400 });

  // 1. Delete in local JSON database
  deleteLocalChapter(user.id, id);

  // 2. Try Supabase deletion
  try {
    const supabase = await createClient();
    await supabase.from('chapters').delete().eq('id', id).eq('user_id', user.id);
  } catch {
    // ignore
  }

  return NextResponse.json({ success: true, id });
}

