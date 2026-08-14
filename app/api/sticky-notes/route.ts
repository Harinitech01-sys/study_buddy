import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getLocalStickyNotes, saveLocalStickyNote, deleteLocalStickyNote } from '@/lib/data/local-db';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const topicId = searchParams.get('topicId') || undefined;

    let notes = [];

    // Try Supabase first
    try {
      const supabase = await createClient();
      let query = supabase
        .from('sticky_notes')
        .select('*')
        .eq('user_id', user.id);

      if (topicId) {
        query = query.or(`topic_id.is.null,topic_id.eq.${topicId}`);
      }

      const { data, error } = await query.order('is_pinned', { ascending: false }).order('created_at', { ascending: false });

      if (!error && data) {
        notes = data;
      }
    } catch {
      // ignore & fallback
    }

    if (notes.length === 0) {
      notes = getLocalStickyNotes(user.id, topicId);
    }

    return NextResponse.json({ success: true, notes });
  } catch (err: unknown) {
    console.error('Fetch sticky notes error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch sticky notes' },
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
    const { id, topicId, subjectId, chapterId, title, content, color, isPinned } = body;

    const payload = {
      user_id: user.id,
      topic_id: topicId || null,
      subject_id: subjectId || null,
      chapter_id: chapterId || null,
      title: title !== undefined ? title : null,
      content: content !== undefined ? content : '',
      color: color || 'yellow',
      is_pinned: Boolean(isPinned),
    };

    let noteRecord = null;

    // Try Supabase upsert
    try {
      const supabase = await createClient();
      if (id) {
        const { data, error } = await supabase
          .from('sticky_notes')
          .update({
            title: payload.title,
            content: payload.content,
            color: payload.color,
            is_pinned: payload.is_pinned,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id)
          .eq('user_id', user.id)
          .select()
          .single();

        if (!error && data) {
          noteRecord = data;
        }
      } else {
        const { data, error } = await supabase
          .from('sticky_notes')
          .insert(payload)
          .select()
          .single();

        if (!error && data) {
          noteRecord = data;
        }
      }
    } catch {
      // ignore & fallback
    }

    // Always keep local DB synced
    const localRecord = saveLocalStickyNote(user.id, {
      id,
      topic_id: payload.topic_id,
      subject_id: payload.subject_id,
      chapter_id: payload.chapter_id,
      title: payload.title,
      content: payload.content,
      color: payload.color,
      is_pinned: payload.is_pinned,
    });

    if (!noteRecord) {
      noteRecord = localRecord;
    }

    return NextResponse.json({ success: true, note: noteRecord });
  } catch (err: unknown) {
    console.error('Save sticky note error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save sticky note' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Sticky note id is required' }, { status: 400 });
    }

    try {
      const supabase = await createClient();
      await supabase.from('sticky_notes').delete().eq('id', id).eq('user_id', user.id);
    } catch {
      // ignore & fallback
    }

    deleteLocalStickyNote(user.id, id);

    return NextResponse.json({ success: true, id });
  } catch (err: unknown) {
    console.error('Delete sticky note error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete sticky note' },
      { status: 500 }
    );
  }
}
