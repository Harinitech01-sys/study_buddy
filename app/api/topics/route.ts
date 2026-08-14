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
    const topic = getLocalTopicById(user.id, id);
    return NextResponse.json({ topic });
  }

  const topics = getLocalTopics(user.id, chapterId);
  return NextResponse.json({ topics });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.name || !body.subjectId || !body.chapterId) {
    return NextResponse.json({ error: 'Name, subjectId, and chapterId are required' }, { status: 400 });
  }
  const topic = saveLocalTopic(user.id, body.subjectId, body.chapterId, body.name);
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

