import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const contentType = request.headers.get('content-type') || '';
    let fileBuffer: Buffer | null = null;
    let fileName = '';
    let mimeType = 'image/png';
    let topicId = 'general';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File | null;
      topicId = (formData.get('topicId') as string) || 'general';

      if (!file) {
        return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
      }

      mimeType = file.type || 'image/png';
      const arrayBuffer = await file.arrayBuffer();
      fileBuffer = Buffer.from(arrayBuffer);
      const ext = mimeType.split('/')[1] || 'png';
      fileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    } else {
      const body = await request.json();
      const { base64, topicId: tid, name } = body;
      topicId = tid || 'general';

      if (!base64) {
        return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
      }

      const match = base64.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        fileBuffer = Buffer.from(match[2], 'base64');
      } else {
        fileBuffer = Buffer.from(base64, 'base64');
      }

      const ext = mimeType.split('/')[1] || 'png';
      fileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    }

    if (!fileBuffer || fileBuffer.length === 0) {
      return NextResponse.json({ error: 'Empty file buffer' }, { status: 400 });
    }

    let publicUrl = '';

    // 1. Try Supabase Storage upload
    try {
      const supabase = await createClient();
      const storagePath = `${user.id}/${topicId}/${fileName}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('workspace-images')
        .upload(storagePath, fileBuffer, {
          contentType: mimeType,
          upsert: true,
        });

      if (!uploadError && uploadData) {
        const { data: urlData } = supabase.storage
          .from('workspace-images')
          .getPublicUrl(storagePath);

        if (urlData?.publicUrl) {
          publicUrl = urlData.publicUrl;
        }
      }
    } catch {
      // Supabase storage bucket unconfigured or offline - fallback to local storage
    }

    // 2. Fallback to local persistent storage in public/uploads/
    if (!publicUrl) {
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const localFilePath = path.join(uploadsDir, fileName);
      fs.writeFileSync(localFilePath, fileBuffer);
      publicUrl = `/uploads/${fileName}`;
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      fileName,
    });
  } catch (err: unknown) {
    console.error('Image upload failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Image upload failed' },
      { status: 500 }
    );
  }
}
