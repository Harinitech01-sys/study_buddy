import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createSession } from '@/lib/auth/session';
import { findLocalUserByEmail, saveLocalUser } from '@/lib/auth/users-store';

export async function POST() {
  try {
    const demoEmail = 'student@example.com';
    let demoUser = findLocalUserByEmail(demoEmail);

    if (!demoUser) {
      const passwordHash = await bcrypt.hash('demo123456', 10);
      demoUser = saveLocalUser({
        email: demoEmail,
        password_hash: passwordHash,
        display_name: 'Demo Student',
      });
    }

    await createSession({
      id: demoUser.id,
      email: demoUser.email,
      displayName: demoUser.display_name || 'Demo Student',
    });

    return NextResponse.json({
      success: true,
      user: {
        id: demoUser.id,
        email: demoUser.email,
        displayName: demoUser.display_name || 'Demo Student',
      },
    });
  } catch (err: unknown) {
    console.error('Demo auth error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to start demo session' },
      { status: 500 }
    );
  }
}
