import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createClient } from '@/lib/supabase/server';
import { createSession } from '@/lib/auth/session';
import { findLocalUserByEmail, saveLocalUser } from '@/lib/auth/users-store';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, confirmPassword, displayName } = body;

    if (!email || !password || !confirmPassword) {
      return NextResponse.json(
        { error: 'Email, Password, and Confirm Password are required.' },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match. Please verify your entries.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);
    const userDisplayName = displayName?.trim() || cleanEmail.split('@')[0];

    // Check if user already exists locally
    const existingLocal = findLocalUserByEmail(cleanEmail);
    if (existingLocal) {
      return NextResponse.json(
        { error: 'An account with this email address already exists. Please Sign In instead.' },
        { status: 400 }
      );
    }

    // Always create local user account first (Instant & Fail-safe)
    const localUser = saveLocalUser({
      email: cleanEmail,
      password_hash: passwordHash,
      display_name: userDisplayName,
    });

    // Optionally attempt Supabase sync if valid Supabase configuration is present
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        await supabase.from('users').insert({
          id: localUser.id,
          email: cleanEmail,
          password_hash: passwordHash,
          display_name: userDisplayName,
        });
      } catch (err) {
        console.warn('Supabase sync skipped:', err);
      }
    }

    // Create active user session
    await createSession({
      id: localUser.id,
      email: localUser.email,
      displayName: localUser.display_name,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: localUser.id,
        email: localUser.email,
        displayName: localUser.display_name,
      },
    });
  } catch (err: unknown) {
    console.error('Signup error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to create account.' },
      { status: 500 }
    );
  }
}
