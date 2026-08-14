import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createClient } from '@/lib/supabase/server';
import { createSession } from '@/lib/auth/session';
import { findLocalUserByEmail } from '@/lib/auth/users-store';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and Password are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    let foundUser: { id: string; email: string; password_hash: string; display_name?: string } | null = null;

    // Check local store first (Instant response)
    const localUser = findLocalUserByEmail(cleanEmail);
    if (localUser) {
      foundUser = localUser;
    } else if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const { data: dbUser } = await supabase
          .from('users')
          .select('id, email, password_hash, display_name')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (dbUser) {
          foundUser = dbUser;
        }
      } catch (sbErr) {
        console.warn('Supabase lookup skipped:', sbErr);
      }
    }

    if (!foundUser) {
      return NextResponse.json(
        { error: 'No account found with this email. Please check your spelling or Sign Up.' },
        { status: 401 }
      );
    }

    // Verify bcrypt password hash
    const isValidPassword = await bcrypt.compare(password, foundUser.password_hash);

    if (!isValidPassword) {
      return NextResponse.json(
        { error: 'Incorrect password. Please check your credentials and try again.' },
        { status: 401 }
      );
    }

    const displayName = foundUser.display_name || foundUser.email.split('@')[0];

    // Create HTTP-only session cookie
    await createSession({
      id: foundUser.id,
      email: foundUser.email,
      displayName,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: foundUser.id,
        email: foundUser.email,
        displayName,
      },
    });
  } catch (err: unknown) {
    console.error('Login error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid email or password.' },
      { status: 500 }
    );
  }
}
