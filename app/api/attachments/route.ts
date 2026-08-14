import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getLocalAttachments, saveLocalAttachment, deleteLocalAttachment } from '@/lib/data/local-db';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const topicId = searchParams.get('topicId');

    if (!topicId) {
      return NextResponse.json({ error: 'topicId query parameter is required' }, { status: 400 });
    }

    let attachments = [];

    // Try Supabase first
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('attachments')
        .select('*')
        .eq('user_id', user.id)
        .eq('topic_id', topicId)
        .order('created_at', { ascending: false });

      if (!error && data) {
        attachments = data;
      }
    } catch {
      // ignore & fallback
    }

    // Fallback to local DB if Supabase returns nothing or failed
    if (attachments.length === 0) {
      attachments = getLocalAttachments(user.id, topicId);
    }

    return NextResponse.json({ success: true, attachments });
  } catch (err: unknown) {
    console.error('Fetch attachments error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch attachments' },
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

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const topicId = (formData.get('topicId') as string) || '';
    const subjectId = (formData.get('subjectId') as string) || null;
    const chapterId = (formData.get('chapterId') as string) || null;

    if (!file || !topicId) {
      return NextResponse.json({ error: 'File and topicId are required' }, { status: 400 });
    }

    const originalName = file.name || 'file';
    const mimeType = file.type || 'application/octet-stream';
    const fileSize = file.size || 0;
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const ext = originalName.includes('.') ? originalName.split('.').pop() : 'bin';
    const safeStorageName = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const storagePath = `${user.id}/${subjectId || 'nosubject'}/${chapterId || 'nochapter'}/${topicId}/${safeStorageName}`;

    let publicUrl = '';

    // 1. Try Supabase Storage upload bucket 'study-files'
    try {
      const supabase = await createClient();
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('study-files')
        .upload(storagePath, fileBuffer, {
          contentType: mimeType,
          upsert: true,
        });

      if (!uploadError && uploadData) {
        const { data: urlData } = supabase.storage.from('study-files').getPublicUrl(storagePath);
        if (urlData?.publicUrl) {
          publicUrl = urlData.publicUrl;
        }
      }
    } catch {
      // Fallback
    }

    // 2. Local disk fallback
    if (!publicUrl) {
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'files');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      const localFilePath = path.join(uploadsDir, safeStorageName);
      fs.writeFileSync(localFilePath, fileBuffer);
      publicUrl = `/uploads/files/${safeStorageName}`;
    }

    const attachmentRecordData = {
      user_id: user.id,
      topic_id: topicId,
      subject_id: subjectId,
      chapter_id: chapterId,
      file_name: originalName,
      file_type: mimeType,
      file_size: fileSize,
      storage_path: storagePath,
      url: publicUrl,
    };

    let attachmentRecord = null;

    // Save into Supabase table
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('attachments')
        .insert(attachmentRecordData)
        .select()
        .single();

      if (!error && data) {
        attachmentRecord = data;
      }
    } catch {
      // Fallback
    }

    // Always keep local DB in sync as fallback
    const localRecord = saveLocalAttachment(attachmentRecordData);
    if (!attachmentRecord) {
      attachmentRecord = localRecord;
    }

    return NextResponse.json({
      success: true,
      attachment: attachmentRecord,
    });
  } catch (err: unknown) {
    console.error('Upload attachment error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to upload attachment' },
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
      return NextResponse.json({ error: 'Attachment id is required' }, { status: 400 });
    }

    let deletedFromSupabase = false;
    let storagePath = '';

    try {
      const supabase = await createClient();
      const { data: existing } = await supabase
        .from('attachments')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existing) {
        storagePath = existing.storage_path;
        await supabase.from('attachments').delete().eq('id', id).eq('user_id', user.id);
        if (storagePath) {
          await supabase.storage.from('study-files').remove([storagePath]);
        }
        deletedFromSupabase = true;
      }
    } catch {
      // ignore & fallback
    }

    // Local DB cleanup
    const localTarget = deleteLocalAttachment(user.id, id);
    if (localTarget?.storage_path) {
      const localFileName = path.basename(localTarget.url);
      const localFilePath = path.join(process.cwd(), 'public', 'uploads', 'files', localFileName);
      if (fs.existsSync(localFilePath)) {
        try {
          fs.unlinkSync(localFilePath);
        } catch {
          // ignore
        }
      }
    }

    return NextResponse.json({ success: true, id });
  } catch (err: unknown) {
    console.error('Delete attachment error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete attachment' },
      { status: 500 }
    );
  }
}
