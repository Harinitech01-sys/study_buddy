import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getLocalChapters, getLocalChapterById, saveLocalChapter, deleteLocalChapter } from '@/lib/data/local-db';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';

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

  let createdChapter: any = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('chapters')
        .insert({
          user_id: user.id,
          subject_id: body.subjectId,
          name: body.name.trim(),
          position: 0,
        })
        .select()
        .single();

      if (error) {
        console.error('Supabase chapter creation error:', error);
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (data) {
        createdChapter = data;
      }
    } catch (sbErr: any) {
      console.error('Supabase chapter creation exception:', sbErr);
      return NextResponse.json({ error: sbErr.message || 'Database error during chapter creation' }, { status: 500 });
    }
  }

  if (!createdChapter) {
    createdChapter = saveLocalChapter(user.id, body.subjectId, body.name);
  } else {
    // Keep local DB in sync as backup (caught safely for EROFS)
    saveLocalChapter(user.id, body.subjectId, body.name);
  }

  return NextResponse.json({ chapter: createdChapter });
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

