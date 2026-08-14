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
    let chapter = getLocalChapterById(user.id, id);
    if (!chapter) {
      try {
        const supabase = await createClient();
        const { data } = await supabase
          .from('chapters')
          .select('*')
          .eq('id', id)
          .eq('user_id', user.id)
          .maybeSingle();
        if (data) chapter = data as any;
      } catch {
        // ignore
      }
    }
    return NextResponse.json({ chapter });
  }

  let chapters = getLocalChapters(user.id, subjectId);
  if (chapters.length === 0) {
    try {
      const supabase = await createClient();
      let query = supabase.from('chapters').select('*').eq('user_id', user.id).order('position');
      if (subjectId) query = query.eq('subject_id', subjectId);
      const { data } = await query;
      if (data && data.length > 0) chapters = data as any;
    } catch {
      // ignore
    }
  }
  return NextResponse.json({ chapters });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.name || !body.subjectId) {
    return NextResponse.json({ error: 'Name and subjectId are required' }, { status: 400 });
  }

  // 1. Save in local JSON database
  const chapter = saveLocalChapter(user.id, body.subjectId, body.name);

  // 2. Try Supabase sync with same ID
  try {
    const supabase = await createClient();
    await supabase.from('chapters').insert({
      id: chapter.id,
      user_id: user.id,
      subject_id: body.subjectId,
      name: chapter.name,
      position: chapter.position,
    });
  } catch {
    // ignore
  }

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

