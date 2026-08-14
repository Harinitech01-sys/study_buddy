'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserSettings } from '@/types/index';

const LOCAL_USER_ID = '00000000-0000-0000-0000-000000000000';
const LOCAL_STORAGE_KEY = 'study_organizer_user_settings';

interface ThemeContextType {
  settings: UserSettings;
  updateSettings: (partial: Partial<UserSettings>) => void;
}

export const AVAILABLE_THEME_IMAGES = [
  { id: 'none', name: 'Default Clean', src: '' },
  { id: 'theme-1', name: 'Theme 1', src: '/themes/theme-1.jpeg' },
  { id: 'theme-2', name: 'Theme 2', src: '/themes/theme-2.jpeg' },
  { id: 'theme-3', name: 'Theme 3', src: '/themes/theme-3.jpeg' },
  { id: 'theme-4', name: 'Theme 4', src: '/themes/theme-4.jpg' },
];

export const defaultSettings: UserSettings = {
  id: '',
  user_id: LOCAL_USER_ID,
  theme_mode: 'system',
  background_type: 'custom',
  background_image: '/themes/theme-1.jpeg',
  background_overlay: 0.4,
  background_blur: 0,
  background_opacity: 1.0,
  accent_color: '#4F46E5',
  sidebar_style: 'glass',
  content_style: 'glass',
  editor_width: 'comfortable',
  font_family: 'inter',
  font_size: 'medium',
  border_radius: 'rounded',
  editor_opacity: 0.95,
  created_at: '',
  updated_at: '',
};

export function normalizeSettings(rawSettings: any): UserSettings {
  const base = rawSettings && typeof rawSettings === 'object' ? rawSettings : {};

  const parseNum = (val: any, defaultVal: number, min?: number, max?: number): number => {
    if (val === undefined || val === null || val === '') return defaultVal;
    const n = Number(val);
    if (isNaN(n)) return defaultVal;
    if (min !== undefined && n < min) return min;
    if (max !== undefined && n > max) return max;
    return n;
  };

  return {
    id: String(base.id ?? defaultSettings.id),
    user_id: String(base.user_id ?? defaultSettings.user_id),
    theme_mode: ['light', 'dark', 'system'].includes(base.theme_mode)
      ? base.theme_mode
      : defaultSettings.theme_mode,
    background_type: ['default', 'custom'].includes(base.background_type)
      ? base.background_type
      : defaultSettings.background_type,
    background_image: typeof base.background_image === 'string'
      ? base.background_image
      : defaultSettings.background_image,
    background_overlay: parseNum(base.background_overlay, defaultSettings.background_overlay, 0, 1),
    background_blur: parseNum(base.background_blur, defaultSettings.background_blur, 0, 50),
    background_opacity: parseNum(base.background_opacity, defaultSettings.background_opacity, 0, 1),
    accent_color: typeof base.accent_color === 'string' && base.accent_color
      ? base.accent_color
      : defaultSettings.accent_color,
    sidebar_style: ['solid', 'glass', 'transparent', 'auto'].includes(base.sidebar_style)
      ? base.sidebar_style
      : defaultSettings.sidebar_style,
    content_style: ['solid', 'glass', 'transparent'].includes(base.content_style)
      ? base.content_style
      : defaultSettings.content_style,
    editor_width: ['narrow', 'comfortable', 'wide'].includes(base.editor_width)
      ? base.editor_width
      : defaultSettings.editor_width,
    font_family: ['inter', 'system', 'serif', 'mono'].includes(base.font_family)
      ? base.font_family
      : defaultSettings.font_family,
    font_size: ['small', 'medium', 'large'].includes(base.font_size)
      ? base.font_size
      : defaultSettings.font_size,
    border_radius: ['sharp', 'medium', 'rounded'].includes(base.border_radius)
      ? base.border_radius
      : defaultSettings.border_radius,
    editor_opacity: parseNum(base.editor_opacity, defaultSettings.editor_opacity, 0, 1),
    focus_duration: base.focus_duration !== undefined ? parseNum(base.focus_duration, 25, 1, 180) : undefined,
    short_break_duration: base.short_break_duration !== undefined ? parseNum(base.short_break_duration, 5, 1, 60) : undefined,
    long_break_duration: base.long_break_duration !== undefined ? parseNum(base.long_break_duration, 15, 1, 60) : undefined,
    created_at: String(base.created_at ?? defaultSettings.created_at),
    updated_at: String(base.updated_at ?? defaultSettings.updated_at),
  };
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings?: Partial<UserSettings>;
}) {
  // Deterministic state initialization: strictly identical on server and client initial render
  const [settings, setSettings] = useState<UserSettings>(() =>
    normalizeSettings(initialSettings ? { ...defaultSettings, ...initialSettings } : defaultSettings)
  );

  // Load browser localStorage and remote settings AFTER client hydration completes
  useEffect(() => {
    // 1. Read from localStorage after hydration
    if (typeof window !== 'undefined') {
      try {
        const localSaved = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (localSaved) {
          const parsed = JSON.parse(localSaved);
          setSettings((prev) => normalizeSettings({ ...prev, ...parsed }));
        }
      } catch {
        // ignore
      }
    }

    // 2. Fetch remote settings from API / Supabase
    async function loadSavedSettings() {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.settings) {
            const normalizedRemote = normalizeSettings(data.settings);
            setSettings((prev) => {
              const merged = normalizeSettings({ ...prev, ...normalizedRemote });
              if (typeof window !== 'undefined') {
                try {
                  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
                } catch {
                  // ignore
                }
              }
              return merged;
            });
          }
        }
      } catch (err) {
        console.warn('Could not load remote theme settings:', err);
      }
    }

    loadSavedSettings();
  }, []);

  // Apply theme CSS variables & mode classes dynamically to documentElement
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const root = document.documentElement;
    const isDark =
      settings.theme_mode === 'dark' ||
      (settings.theme_mode === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // Apply CSS design tokens
    root.style.setProperty('--accent-color', settings.accent_color);
    root.style.setProperty('--bg-overlay', settings.background_overlay.toString());
    root.style.setProperty('--bg-blur', `${settings.background_blur}px`);
    root.style.setProperty('--bg-opacity', settings.background_opacity.toString());

    // Font Family CSS
    let fontCSS = 'Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    if (settings.font_family === 'system') fontCSS = 'system-ui, -apple-system, sans-serif';
    else if (settings.font_family === 'serif') fontCSS = 'Georgia, Cambria, serif';
    else if (settings.font_family === 'mono') fontCSS = 'ui-monospace, SFMono-Regular, monospace';
    root.style.setProperty('--user-font-family', fontCSS);

    // Font Size CSS
    let fontSizeCSS = '1rem';
    if (settings.font_size === 'small') fontSizeCSS = '0.875rem';
    else if (settings.font_size === 'large') fontSizeCSS = '1.125rem';
    root.style.setProperty('--user-font-size', fontSizeCSS);

    // Editor Width Max
    let widthCSS = '48rem'; // comfortable
    if (settings.editor_width === 'narrow') widthCSS = '36rem';
    else if (settings.editor_width === 'wide') widthCSS = '64rem';
    root.style.setProperty('--user-editor-width', widthCSS);

    // Border Radius
    let radiusCSS = '0.75rem'; // medium
    if (settings.border_radius === 'sharp') radiusCSS = '0.25rem';
    else if (settings.border_radius === 'rounded') radiusCSS = '1.25rem';
    root.style.setProperty('--user-border-radius', radiusCSS);
  }, [settings]);

  const updateSettings = (partial: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = normalizeSettings({ ...prev, ...partial });
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }

      // Persist user changes to server / Supabase
      fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).catch((err) => console.warn('Failed persisting user settings:', err));

      return next;
    });
  };

  const hasBgImage = Boolean(settings.background_image && settings.background_image !== '');

  return (
    <ThemeContext.Provider value={{ settings, updateSettings }}>
      <div
        className={`min-h-screen transition-colors duration-200 ${
          hasBgImage ? 'bg-transparent' : 'bg-slate-50 dark:bg-slate-950'
        }`}
        style={{
          fontFamily: 'var(--user-font-family)',
          fontSize: 'var(--user-font-size)',
        }}
      >
        {/* Full-screen background image container */}
        {hasBgImage && (
          <div
            className="fixed inset-0 -z-10 bg-cover bg-center transition-all duration-300 pointer-events-none"
            style={{
              backgroundImage: `url('${settings.background_image}')`,
              filter: `blur(${settings.background_blur}px)`,
              opacity: settings.background_opacity,
            }}
          >
            <div
              className="absolute inset-0 bg-slate-950 transition-opacity duration-300"
              style={{ opacity: settings.background_overlay }}
            />
          </div>
        )}
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useThemeContext() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeContext must be used within a ThemeProvider');
  }
  return context;
}


