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

    let userId = crypto.randomUUID();

    // Check if user already exists in Supabase or local memory
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const { data: existingUser } = await supabase
          .from('users')
          .select('id')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (existingUser) {
          return NextResponse.json(
            { error: 'An account with this email address already exists. Please Sign In instead.' },
            { status: 400 }
          );
        }

        // Try Supabase auth.signUp or database insert
        const { data: authData } = await supabase.auth.signUp({
          email: cleanEmail,
          password: password,
          options: {
            data: { display_name: userDisplayName },
          },
        });

        if (authData?.user?.id) {
          userId = authData.user.id;
        }

        await supabase.from('users').insert({
          id: userId,
          email: cleanEmail,
          password_hash: passwordHash,
          display_name: userDisplayName,
        });
      } catch (err) {
        console.warn('Supabase auth signup notice:', err);
      }
    } else {
      const existingLocal = findLocalUserByEmail(cleanEmail);
      if (existingLocal) {
        return NextResponse.json(
          { error: 'An account with this email address already exists. Please Sign In instead.' },
          { status: 400 }
        );
      }
      // Save local in-memory/read-only user without throwing EROFS
      saveLocalUser({
        email: cleanEmail,
        password_hash: passwordHash,
        display_name: userDisplayName,
      });
    }

    // Create active user session cookie
    await createSession({
      id: userId,
      email: cleanEmail,
      displayName: userDisplayName,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: userId,
        email: cleanEmail,
        displayName: userDisplayName,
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
