'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, LogOut, Settings, Menu, Sun, Moon } from 'lucide-react';
import { useThemeContext } from '@/lib/theme/ThemeContext';

interface HeaderProps {
  onToggleSidebar?: () => void;
  onToggleStickyNotes?: () => void;
  userEmail?: string;
  userDisplayName?: string;
}

export function Header({
  onToggleSidebar,
  onToggleStickyNotes,
  userEmail = 'student@example.com',
  userDisplayName = 'Student',
}: HeaderProps) {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const router = useRouter();
  const { settings, updateSettings } = useThemeContext();

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      router.push('/login');
      router.refresh();
    }
  };

  const toggleTheme = () => {
    updateSettings({
      theme_mode: settings.theme_mode === 'dark' ? 'light' : 'dark',
    });
  };

  return (
    <header className="h-14 px-4 md:px-6 border-b border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md sticky top-0 z-20 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          title="Toggle Menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <span>Home</span>
          <span>&gt;</span>
          <span className="text-slate-900 dark:text-slate-100 font-bold">Study Space</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Sticky Notes Quick Button */}
        {onToggleStickyNotes && (
          <button
            onClick={onToggleStickyNotes}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 hover:bg-amber-100 dark:hover:bg-amber-900/80 text-xs font-bold transition-all shadow-2xs"
            title="Open Sticky Notes"
          >
            <span>📌</span>
            <span className="hidden sm:inline">Sticky Notes</span>
          </button>
        )}

        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Toggle Theme"
        >

          {settings.theme_mode === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-500" />
          )}
        </button>

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <div
              className="w-7 h-7 rounded-lg text-white font-bold flex items-center justify-center text-xs shadow-sm"
              style={{ backgroundColor: 'var(--accent-color, #4F46E5)' }}
            >
              {userDisplayName.charAt(0).toUpperCase()}
            </div>
          </button>

          {showProfileMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowProfileMenu(false)} />
              <div className="absolute right-0 top-10 w-56 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2 z-20 space-y-1 text-xs">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="font-bold text-slate-900 dark:text-slate-100">{userDisplayName}</div>
                  <div className="text-[11px] text-slate-400 truncate">{userEmail}</div>
                </div>
                <Link
                  href="/settings"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-400" /> Settings
                </Link>
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 font-medium text-left"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
