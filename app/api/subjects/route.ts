import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getLocalSubjects, getLocalSubjectById, saveLocalSubject, deleteLocalSubject } from '@/lib/data/local-db';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (id) {
    let subject = getLocalSubjectById(user.id, id);
    if (!subject) {
      try {
        const supabase = await createClient();
        const { data } = await supabase
          .from('subjects')
          .select('*')
          .eq('id', id)
          .eq('user_id', user.id)
          .maybeSingle();
        if (data) subject = data as any;
      } catch {
        // ignore
      }
    }
    return NextResponse.json({ subject });
  }

  let subjects = getLocalSubjects(user.id);
  if (subjects.length === 0) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from('subjects').select('*').eq('user_id', user.id).order('position');
      if (data && data.length > 0) subjects = data as any;
    } catch {
      // ignore
    }
  }
  return NextResponse.json({ subjects });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.name) return NextResponse.json({ error: 'Subject name is required' }, { status: 400 });

  let createdSubject: any = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('subjects')
        .insert({
          user_id: user.id,
          name: body.name.trim(),
          icon: body.icon || '📚',
          color: body.color || '#4F46E5',
          position: 0,
        })
        .select()
        .single();

      if (error) {
        console.error('Supabase subject creation error:', error);
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (data) {
        createdSubject = data;
      }
    } catch (sbErr: any) {
      console.error('Supabase subject creation exception:', sbErr);
      return NextResponse.json({ error: sbErr.message || 'Database error during subject creation' }, { status: 500 });
    }
  }

  if (!createdSubject) {
    createdSubject = saveLocalSubject(user.id, body.name, body.icon, body.color);
  } else {
    // Keep local DB in sync as backup (caught safely for EROFS)
    saveLocalSubject(user.id, body.name, body.icon, body.color);
  }

  return NextResponse.json({ subject: createdSubject });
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

