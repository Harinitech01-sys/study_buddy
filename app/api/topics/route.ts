import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getLocalTopics, getLocalTopicById, saveLocalTopic, deleteLocalTopic } from '@/lib/data/local-db';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const chapterId = searchParams.get('chapterId') || undefined;
  const id = searchParams.get('id');

  if (id) {
    let topic = getLocalTopicById(user.id, id);
    if (!topic) {
      try {
        const supabase = await createClient();
        const { data } = await supabase
          .from('topics')
          .select('*')
          .eq('id', id)
          .eq('user_id', user.id)
          .maybeSingle();
        if (data) topic = data as any;
      } catch {
        // ignore
      }
    }
    return NextResponse.json({ topic });
  }

  let topics = getLocalTopics(user.id, chapterId);
  if (topics.length === 0) {
    try {
      const supabase = await createClient();
      let query = supabase.from('topics').select('*').eq('user_id', user.id).order('position');
      if (chapterId) query = query.eq('chapter_id', chapterId);
      const { data } = await query;
      if (data && data.length > 0) topics = data as any;
    } catch {
      // ignore
    }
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

  // 1. Save in local JSON database
  const topic = saveLocalTopic(user.id, body.subjectId, body.chapterId, body.name);

  // 2. Try Supabase sync with same ID
  try {
    const supabase = await createClient();
    await supabase.from('topics').insert({
      id: topic.id,
      user_id: user.id,
      subject_id: body.subjectId,
      chapter_id: body.chapterId,
      name: topic.name,
      position: topic.position,
      is_favorite: false,
    });
  } catch {
    // ignore Supabase sync error
  }

  return NextResponse.json({ topic });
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

