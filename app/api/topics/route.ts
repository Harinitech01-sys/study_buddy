import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getLocalTopics, getLocalTopicById, saveLocalTopic, deleteLocalTopic } from '@/lib/data/local-db';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const chapterId = searchParams.get('chapterId') || undefined;
  const id = searchParams.get('id');

  if (id) {
    let topic: any = null;
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const { data } = await supabase
          .from('topics')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (data) topic = data;
      } catch {
        // ignore
      }
    }
    if (!topic) {
      topic = getLocalTopicById(user.id, id);
    }
    return NextResponse.json({ topic });
  }

  let topics: any[] = [];
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      let query = supabase.from('topics').select('*').eq('user_id', user.id).order('position');
      if (chapterId) query = query.eq('chapter_id', chapterId);
      const { data } = await query;
      if (data && data.length > 0) topics = data;
    } catch {
      // ignore
    }
  }

  if (topics.length === 0) {
    topics = getLocalTopics(user.id, chapterId);
  }
  return NextResponse.json({ topics });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.name || !body.subjectId || !body.chapterId) {
    return NextResponse.json({ error: 'Name, subjectId, and chapterId are required' }, { status: 400 });
  }

  let createdTopic: any = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('topics')
        .insert({
          user_id: user.id,
          subject_id: body.subjectId,
          chapter_id: body.chapterId,
          name: body.name.trim(),
          position: 0,
          is_favorite: false,
        })
        .select()
        .single();

      if (error) {
        console.error('Supabase topic creation error:', error);
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (data) {
        createdTopic = data;
      }
    } catch (sbErr: any) {
      console.error('Supabase topic creation exception:', sbErr);
      return NextResponse.json({ error: sbErr.message || 'Database error during topic creation' }, { status: 500 });
    }
  }

  if (!createdTopic) {
    createdTopic = saveLocalTopic(user.id, body.subjectId, body.chapterId, body.name);
  } else {
    // Keep local DB in sync as backup (caught safely for EROFS)
    saveLocalTopic(user.id, body.subjectId, body.chapterId, body.name);
  }

  return NextResponse.json({ topic: createdTopic });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Topic ID is required' }, { status: 400 });

  // 1. Delete in local JSON database
  deleteLocalTopic(user.id, id);

  // 2. Try Supabase deletion
  try {
    const supabase = await createClient();
    await supabase.from('topics').delete().eq('id', id).eq('user_id', user.id);
    await supabase.from('documents').delete().eq('topic_id', id).eq('user_id', user.id);
  } catch {
    // ignore
  }

  return NextResponse.json({ success: true, id });
}

