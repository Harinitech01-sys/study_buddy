import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getLocalNoteByTopic, saveLocalNote } from '@/lib/auth/notes-store';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const topicId = searchParams.get('topicId');

    if (!topicId) {
      return NextResponse.json({ error: 'topicId is required' }, { status: 400 });
    }

    // 1. Try local note store first for instant response
    const localNote = getLocalNoteByTopic(topicId, user.id);

    // 2. Try Supabase documents table
    try {
      const supabase = await createClient();

      const { data: doc1 } = await supabase
        .from('documents')
        .select('*')
        .eq('topic_id', topicId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (doc1) {
        return NextResponse.json({ success: true, note: doc1 });
      }

      const { data: doc2 } = await supabase
        .from('topic_documents')
        .select('*')
        .eq('topic_id', topicId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (doc2) {
        return NextResponse.json({ success: true, note: doc2 });
      }
    } catch {
      // ignore Supabase error
    }

    if (localNote) {
      return NextResponse.json({ success: true, note: localNote });
    }

    return NextResponse.json({ success: true, note: null });
  } catch (err: unknown) {
    console.error('Failed fetching note:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error fetching note' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { topicId, content } = body;

    if (!topicId) {
      return NextResponse.json({ error: 'topicId is required' }, { status: 400 });
    }

    const textOnly = (content || '').replace(/<[^>]*>/g, '');
    const wordCount = textOnly.trim() ? textOnly.trim().split(/\s+/).length : 0;

    // Save to local store (Instant guaranteed persistence)
    const savedLocal = saveLocalNote(topicId, user.id, content || '', wordCount);

    // Try Supabase sync
    try {
      const supabase = await createClient();

      // Upsert into documents table
      const { data: existingDoc } = await supabase
        .from('documents')
        .select('id')
        .eq('topic_id', topicId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existingDoc) {
        await supabase
          .from('documents')
          .update({
            content: content || '',
            word_count: wordCount,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingDoc.id);
      } else {
        await supabase.from('documents').insert({
          topic_id: topicId,
          user_id: user.id,
          content: content || '',
          word_count: wordCount,
        });
      }
    } catch {
      // ignore Supabase sync error
    }

    return NextResponse.json({
      success: true,
      note: savedLocal,
    });
  } catch (err: unknown) {
    console.error('Failed saving note:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error saving note' },
      { status: 500 }
    );
  }
}
