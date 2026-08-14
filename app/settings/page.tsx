'use client';

import React, { useState, useEffect } from 'react';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Header } from '@/components/layout/Header';
import { useThemeContext, AVAILABLE_THEME_IMAGES } from '@/lib/theme/ThemeContext';
import {
  Palette,
  Check,
  Sliders,
  Sun,
  Moon,
  Monitor,
  Type,
  Layout,
  Sparkles,
  Maximize2,
} from 'lucide-react';
import {
  SidebarStyle,
  ContentStyle,
  EditorWidth,
  FontFamily,
  FontSize,
  BorderRadius,
} from '@/types/index';

const PRESET_ACCENTS = [
  { name: 'Indigo', color: '#4F46E5' },
  { name: 'Purple', color: '#9333EA' },
  { name: 'Blue', color: '#2563EB' },
  { name: 'Green', color: '#16A34A' },
  { name: 'Orange', color: '#EA580C' },
  { name: 'Pink', color: '#EC4899' },
  { name: 'Red', color: '#DC2626' },
];

export default function SettingsPage() {
  const { settings, updateSettings } = useThemeContext();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userDisplayName, setUserDisplayName] = useState('');

  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.authenticated && data.user) {
          setUserEmail(data.user.email);
          setUserDisplayName(data.user.displayName || data.user.email.split('@')[0]);
        }
      } catch {
        // ignore
      }
    }
    loadUser();
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden text-slate-900 dark:text-slate-100 font-sans">
      <Sidebar
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          onToggleSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
        />

        <main className="flex-1 overflow-y-auto p-6 md:p-10">
          <div className="max-w-4xl w-full mx-auto space-y-8">
            {/* Header Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 surface-card surface-glass rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-2xl text-white flex items-center justify-center font-bold text-xl shadow-md"
                  style={{ backgroundColor: 'var(--accent-color, #4F46E5)' }}
                >
                  <Palette className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    Appearance & Theme Settings
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Customize your global workspace background, glassmorphism, accent colors, and typography.
                  </p>
                </div>
              </div>
            </div>

            {/* 1. VISUAL THEME IMAGE GALLERY */}
            <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-500" /> Background Theme Gallery
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select your custom background image. Changes apply immediately across the whole application.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                {AVAILABLE_THEME_IMAGES.map((img) => {
                  const isSelected = settings.background_image === img.src;

                  return (
                    <div
                      key={img.id}
                      onClick={() =>
                        updateSettings({
                          background_image: img.src,
                          background_type: img.src ? 'custom' : 'default',
                        })
                      }
                      className={`group relative rounded-2xl overflow-hidden cursor-pointer border-2 transition-all h-28 flex flex-col justify-between p-3 select-none ${
                        isSelected
                          ? 'border-indigo-600 ring-2 ring-indigo-500/50 shadow-md scale-102'
                          : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                      }`}
                    >
                      {/* Thumbnail image background */}
                      {img.src ? (
                        <div
                          className="absolute inset-0 bg-cover bg-center transition-transform group-hover:scale-105"
                          style={{ backgroundImage: `url('${img.src}')` }}
                        >
                          <div className="absolute inset-0 bg-slate-950/30" />
                        </div>
                      ) : (
                        <div className="absolute inset-0 bg-slate-100 dark:bg-slate-800" />
                      )}

                      {/* Active Checkmark Badge */}
                      <div className="relative z-10 flex justify-end">
                        {isSelected && (
                          <div
                            className="w-5 h-5 rounded-full text-white flex items-center justify-center shadow-xs"
                            style={{ backgroundColor: 'var(--accent-color, #4F46E5)' }}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>

                      <div className="relative z-10 font-bold text-xs text-white drop-shadow-md">
                        {img.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. BACKGROUND ADJUSTMENT SLIDERS */}
            {settings.background_image && (
              <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm space-y-5">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-500" /> Background Image Fine-Tuning
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Overlay Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span>Dark/Light Overlay</span>
                      <span className="text-indigo-500 font-mono">
                        {Math.round(settings.background_overlay * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={settings.background_overlay}
                      onChange={(e) =>
                        updateSettings({ background_overlay: parseFloat(e.target.value) })
                      }
                      className="w-full cursor-pointer"
                      style={{ accentColor: 'var(--accent-color, #4F46E5)' }}
                    />
                  </div>

                  {/* Blur Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span>Background Blur</span>
                      <span className="text-indigo-500 font-mono">{settings.background_blur}px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="20"
                      step="1"
                      value={settings.background_blur}
                      onChange={(e) =>
                        updateSettings({ background_blur: parseInt(e.target.value) })
                      }
                      className="w-full cursor-pointer"
                      style={{ accentColor: 'var(--accent-color, #4F46E5)' }}
                    />
                  </div>

                  {/* Opacity Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span>Image Opacity</span>
                      <span className="text-indigo-500 font-mono">
                        {Math.round((settings.background_opacity ?? 1.0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={settings.background_opacity ?? 1.0}
                      onChange={(e) =>
                        updateSettings({ background_opacity: parseFloat(e.target.value) })
                      }
                      className="w-full cursor-pointer"
                      style={{ accentColor: 'var(--accent-color, #4F46E5)' }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 3. SIDEBAR & CONTENT GLASSMORPHISM STYLES */}
            <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm space-y-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layout className="w-4 h-4 text-indigo-500" /> Layout & Surface Styles
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Sidebar Style */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Sidebar Surface
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['solid', 'glass', 'transparent'] as SidebarStyle[]).map((st) => (
                      <button
                        key={st}
                        onClick={() => updateSettings({ sidebar_style: st })}
                        style={{
                          backgroundColor: settings.sidebar_style === st ? 'var(--accent-color, #4F46E5)' : undefined,
                        }}
                        className={`py-2 px-3 rounded-xl text-xs font-bold capitalize border transition-all ${
                          settings.sidebar_style === st
                            ? 'text-white border-transparent shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Content Style */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Content Cards Surface
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['solid', 'glass', 'transparent'] as ContentStyle[]).map((st) => (
                      <button
                        key={st}
                        onClick={() => updateSettings({ content_style: st })}
                        style={{
                          backgroundColor: settings.content_style === st ? 'var(--accent-color, #4F46E5)' : undefined,
                        }}
                        className={`py-2 px-3 rounded-xl text-xs font-bold capitalize border transition-all ${
                          settings.content_style === st
                            ? 'text-white border-transparent shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. THEME MODE & ACCENT COLOR */}
            <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Theme Mode */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Theme Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => updateSettings({ theme_mode: 'light' })}
                      style={{
                        backgroundColor: settings.theme_mode === 'light' ? 'var(--accent-color, #4F46E5)' : undefined,
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all ${
                        settings.theme_mode === 'light'
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Sun className="w-4 h-4 text-amber-400" /> Light
                    </button>
                    <button
                      onClick={() => updateSettings({ theme_mode: 'dark' })}
                      style={{
                        backgroundColor: settings.theme_mode === 'dark' ? 'var(--accent-color, #4F46E5)' : undefined,
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all ${
                        settings.theme_mode === 'dark'
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Moon className="w-4 h-4 text-indigo-400" /> Dark
                    </button>
                    <button
                      onClick={() => updateSettings({ theme_mode: 'system' })}
                      style={{
                        backgroundColor: settings.theme_mode === 'system' ? 'var(--accent-color, #4F46E5)' : undefined,
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all ${
                        settings.theme_mode === 'system'
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Monitor className="w-4 h-4 text-slate-400" /> System
                    </button>
                  </div>
                </div>

                {/* Accent Color Palette */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Accent Color
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {PRESET_ACCENTS.map((acc) => (
                      <button
                        key={acc.name}
                        onClick={() => updateSettings({ accent_color: acc.color })}
                        style={{ backgroundColor: acc.color }}
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-white transition-transform ${
                          settings.accent_color === acc.color ? 'scale-125 ring-2 ring-indigo-500 shadow-md' : 'hover:scale-110'
                        }`}
                        title={acc.name}
                      >
                        {settings.accent_color === acc.color && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}

                    {/* Custom Color Input Picker */}
                    <div className="relative">
                      <input
                        type="color"
                        value={settings.accent_color}
                        onChange={(e) => updateSettings({ accent_color: e.target.value })}
                        className="w-7 h-7 rounded-full cursor-pointer border-0 bg-transparent"
                        title="Custom Color Picker"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 5. TYPOGRAPHY & EDITOR CONFIGURATION */}
            <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm space-y-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Type className="w-4 h-4 text-indigo-500" /> Typography & Note Writing Width
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Font Family */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Font Family
                  </label>
                  <select
                    value={settings.font_family}
                    onChange={(e) => updateSettings({ font_family: e.target.value as FontFamily })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  >
                    <option value="inter">Inter (Clean Sans)</option>
                    <option value="system">System Default</option>
                    <option value="serif">Serif (Literary)</option>
                    <option value="mono">Monospace (Code)</option>
                  </select>
                </div>

                {/* Font Size */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Font Size
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['small', 'medium', 'large'] as FontSize[]).map((sz) => (
                      <button
                        key={sz}
                        onClick={() => updateSettings({ font_size: sz })}
                        style={{
                          backgroundColor: settings.font_size === sz ? 'var(--accent-color, #4F46E5)' : undefined,
                        }}
                        className={`py-2 px-2 rounded-xl text-xs font-bold capitalize border transition-all ${
                          settings.font_size === sz
                            ? 'text-white border-transparent shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editor Width */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Editor Width
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['narrow', 'comfortable', 'wide'] as EditorWidth[]).map((w) => (
                      <button
                        key={w}
                        onClick={() => updateSettings({ editor_width: w })}
                        style={{
                          backgroundColor: settings.editor_width === w ? 'var(--accent-color, #4F46E5)' : undefined,
                        }}
                        className={`py-2 px-1 rounded-xl text-xs font-bold capitalize border transition-all ${
                          settings.editor_width === w
                            ? 'text-white border-transparent shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 6. BORDER RADIUS CONTROL */}
            <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm space-y-3">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Maximize2 className="w-4 h-4 text-indigo-500" /> UI Corner Radius
              </label>
              <div className="grid grid-cols-3 gap-3">
                {(['sharp', 'medium', 'rounded'] as BorderRadius[]).map((rad) => (
                  <button
                    key={rad}
                    onClick={() => updateSettings({ border_radius: rad })}
                    style={{
                      backgroundColor: settings.border_radius === rad ? 'var(--accent-color, #4F46E5)' : undefined,
                    }}
                    className={`py-3 px-4 rounded-xl text-xs font-bold capitalize border transition-all ${
                      settings.border_radius === rad
                        ? 'text-white border-transparent shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {rad}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
