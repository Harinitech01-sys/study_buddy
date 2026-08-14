import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const SETTINGS_FILE = path.join(DATA_DIR, 'user_settings.json');

function ensureSettingsFile() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(SETTINGS_FILE)) {
      fs.writeFileSync(SETTINGS_FILE, JSON.stringify([]), 'utf-8');
    }
  } catch {
    // Catch EROFS in serverless environment
  }
}

function getLocalSettings(userId: string) {
  try {
    ensureSettingsFile();
    if (!fs.existsSync(SETTINGS_FILE)) return null;
    const content = fs.readFileSync(SETTINGS_FILE, 'utf-8');
    const all = JSON.parse(content || '[]');
    return all.find((s: any) => s.user_id === userId) || null;
  } catch {
    return null;
  }
}

function saveLocalSettings(userId: string, settings: any) {
  try {
    ensureSettingsFile();
    const content = fs.readFileSync(SETTINGS_FILE, 'utf-8');
    const all = JSON.parse(content || '[]');
    const index = all.findIndex((s: any) => s.user_id === userId);
    const updated = {
      ...settings,
      user_id: userId,
      updated_at: new Date().toISOString(),
    };

    if (index >= 0) {
      all[index] = updated;
    } else {
      all.push(updated);
    }
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(all, null, 2), 'utf-8');
    return updated;
  } catch (err) {
    console.error('Error saving local settings:', err);
    return settings;
  }
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let settings = getLocalSettings(user.id);

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) {
      settings = data;
    }
  } catch {
    // ignore
  }

  return NextResponse.json({ success: true, settings });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const savedLocal = saveLocalSettings(user.id, body);

  try {
    const supabase = await createClient();
    await supabase.from('user_settings').upsert(
      {
        user_id: user.id,
        ...body,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
  } catch {
    // ignore
  }

  return NextResponse.json({ success: true, settings: savedLocal });
}
