import React, { useEffect, useRef, useState } from 'react';
import {
  Code2,
  ImagePlus,
  LayoutTemplate,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import {
  DEFAULT_SITE_CUSTOMIZATION,
  normalizeSiteCustomization,
} from '../data/portalStorage';
import { readAndResizeImageFile } from '../utils/imageUpload';
import type { CustomSiteBlock, SiteCustomization } from '../types/portal';

interface WebsiteStudioPanelProps {
  customization: SiteCustomization;
  onSaveCustomization: (next: SiteCustomization, toastMsg: string) => void;
}

const ACCENT_PRESETS: Array<{ label: string; from: string; to: string }> = [
  { label: 'Amber → Indigo', from: '#fcd34d', to: '#6366f1' },
  { label: 'Cyan → Emerald', from: '#22d3ee', to: '#10b981' },
  { label: 'Rose → Violet', from: '#fb7185', to: '#8b5cf6' },
  { label: 'Gold → Crimson', from: '#f59e0b', to: '#e11d48' },
];

export function WebsiteStudioPanel({
  customization,
  onSaveCustomization,
}: WebsiteStudioPanelProps) {
  const [draft, setDraft] = useState<SiteCustomization>(() =>
    normalizeSiteCustomization(customization)
  );
  const [studioSection, setStudioSection] = useState<
    'branding' | 'media' | 'theme' | 'blocks' | 'css'
  >('branding');
  const [isUploadingAsset, setIsUploadingAsset] = useState(false);
  const [assetError, setAssetError] = useState('');

  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const loginBgFileRef = useRef<HTMLInputElement | null>(null);
  const siteBgFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(normalizeSiteCustomization(customization));
  }, [customization]);

  const handleUploadAsset = async (
    file: File | undefined,
    field: 'loginLogoUrl' | 'loginBgUrl' | 'siteBgUrl',
    maxDim: number
  ) => {
    if (!file) return;
    setAssetError('');
    if (!file.type.startsWith('image/')) {
      setAssetError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    setIsUploadingAsset(true);
    try {
      const dataUrl = await readAndResizeImageFile(file, maxDim, 0.84);
      setDraft((prev) => ({ ...prev, [field]: dataUrl }));
    } catch {
      setAssetError('Could not process the selected image. Please try another file.');
    } finally {
      setIsUploadingAsset(false);
    }
  };

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    const normalized = normalizeSiteCustomization({
      ...draft,
      updatedAt: new Date().toLocaleString(),
    });
    onSaveCustomization(normalized, 'Website changes saved and applied live.');
  };

  const handleResetAll = () => {
    const fresh = {
      ...DEFAULT_SITE_CUSTOMIZATION,
      updatedAt: new Date().toLocaleString(),
    };
    setDraft(fresh);
    onSaveCustomization(fresh, 'Reset all website customization to defaults.');
  };

  const handleAddBlock = () => {
    const nextBlock: CustomSiteBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      badge: 'Notice',
      title: 'Important Update',
      body: 'Write your custom notice, schedule, or instructions here.',
      linkLabel: '',
      linkUrl: '',
      placement: 'chooser',
    };
    setDraft((prev) => ({
      ...prev,
      customBlocks: [...prev.customBlocks, nextBlock],
    }));
  };

  const updateBlock = (id: string, patch: Partial<CustomSiteBlock>) => {
    setDraft((prev) => ({
      ...prev,
      customBlocks: prev.customBlocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const removeBlock = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      customBlocks: prev.customBlocks.filter((b) => b.id !== id),
    }));
  };

  const studioTabs: Array<{
    id: 'branding' | 'media' | 'theme' | 'blocks' | 'css';
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'branding', label: 'Texts & Headings', icon: <Type className="w-3.5 h-3.5" /> },
    { id: 'media', label: 'Logos & Backgrounds', icon: <ImagePlus className="w-3.5 h-3.5" /> },
    { id: 'theme', label: 'Colors & Layout', icon: <Palette className="w-3.5 h-3.5" /> },
    { id: 'blocks', label: 'Custom Cards & Links', icon: <LayoutTemplate className="w-3.5 h-3.5" /> },
    { id: 'css', label: 'Advanced CSS', icon: <Code2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-5" noValidate>
      {/* Header Bar */}
      <div className="rounded-2xl bg-slate-950/50 border border-white/20 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-fuchsia-400/20 text-fuchsia-200 border border-fuchsia-300/30">
            <Sparkles className="w-3 h-3" />
            <span>Self-Service Site Studio</span>
          </span>
          <h4 className="font-display text-lg sm:text-xl font-extrabold text-white">
            Customize Entire Website Directly
          </h4>
          <p className="text-xs text-white/75">
            Change any text, title, logo, login background, inner portal wallpaper, colors,
            announcements, custom sections, or CSS styles anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetAll}
            className="px-4 py-2.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Design</span>
          </button>
          <button
            type="submit"
            disabled={isUploadingAsset}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs sm:text-sm font-extrabold shadow-lg hover:brightness-110 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{isUploadingAsset ? 'Processing Image...' : 'Save & Apply Website Changes'}</span>
          </button>
        </div>
      </div>

      {/* Studio Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {studioTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setStudioSection(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
              studioSection === t.id
                ? 'bg-amber-300 text-slate-950 border-amber-200 shadow'
                : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {assetError && (
        <div className="rounded-xl bg-rose-500/25 border border-rose-300/35 px-4 py-2.5 text-xs font-semibold text-rose-100">
          {assetError}
        </div>
      )}

      {/* 1. TEXTS & HEADINGS */}
      {studioSection === 'branding' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl bg-slate-950/45 border border-white/15 p-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
              Portal / Website Name
            </label>
            <input
              type="text"
              value={draft.portalName}
              onChange={(e) => setDraft({ ...draft, portalName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
              Login Button Text
            </label>
            <input
              type="text"
              value={draft.loginButtonText}
              onChange={(e) => setDraft({ ...draft, loginButtonText: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
              Login Screen Subtitle
            </label>
            <input
              type="text"
              value={draft.loginSubtitle}
              onChange={(e) => setDraft({ ...draft, loginSubtitle: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
              Welcome Greeting Prefix
            </label>
            <input
              type="text"
              value={draft.welcomePrefix}
              onChange={(e) => setDraft({ ...draft, welcomePrefix: e.target.value })}
              placeholder="e.g., Welcome"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
              Subject Hub Badge Label
            </label>
            <input
              type="text"
              value={draft.chooserBadgeText}
              onChange={(e) => setDraft({ ...draft, chooserBadgeText: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>

          <div className="md:col-span-2 pt-2 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-200 mb-1.5">
                Out of Syllabus Card Title
              </label>
              <input
                type="text"
                value={draft.outOfSyllabusTitle}
                onChange={(e) => setDraft({ ...draft, outOfSyllabusTitle: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-200 mb-1.5">
                English Card Title &amp; Subtitle
              </label>
              <div className="space-y-2">
                <input
                  type="text"
                  value={draft.englishTitle}
                  onChange={(e) => setDraft({ ...draft, englishTitle: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm font-semibold"
                />
                <input
                  type="text"
                  value={draft.englishSubtitle}
                  onChange={(e) => setDraft({ ...draft, englishSubtitle: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-cyan-200 mb-1.5">
                Maths Card Title &amp; Subtitle
              </label>
              <div className="space-y-2">
                <input
                  type="text"
                  value={draft.mathsTitle}
                  onChange={(e) => setDraft({ ...draft, mathsTitle: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm font-semibold"
                />
                <input
                  type="text"
                  value={draft.mathsSubtitle}
                  onChange={(e) => setDraft({ ...draft, mathsSubtitle: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-200 mb-1.5">
                Adab Card Title &amp; Subtitle
              </label>
              <div className="space-y-2">
                <input
                  type="text"
                  value={draft.adabTitle}
                  onChange={(e) => setDraft({ ...draft, adabTitle: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm font-semibold"
                />
                <input
                  type="text"
                  value={draft.adabSubtitle}
                  onChange={(e) => setDraft({ ...draft, adabSubtitle: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-2 pt-2 border-t border-white/10 space-y-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
                Top Announcement Banner (Optional)
              </label>
              <input
                type="text"
                value={draft.announcementBanner}
                onChange={(e) => setDraft({ ...draft, announcementBanner: e.target.value })}
                placeholder="Leave blank to hide banner, or write a notice for visitors & students"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-white/85 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showAnnouncementOnLogin}
                onChange={(e) =>
                  setDraft({ ...draft, showAnnouncementOnLogin: e.target.checked })
                }
                className="rounded accent-amber-300"
              />
              <span>Show announcement banner on Login page as well</span>
            </label>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
                Footer Note (Optional)
              </label>
              <input
                type="text"
                value={draft.footerNote}
                onChange={(e) => setDraft({ ...draft, footerNote: e.target.value })}
                placeholder="e.g., Wafd Student Portal · 2026"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. LOGOS & BACKGROUNDS */}
      {studioSection === 'media' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Website Logo */}
          <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                Website Logo (All Pages &amp; Tab)
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft({ ...draft, loginLogoUrl: DEFAULT_SITE_CUSTOMIZATION.loginLogoUrl })
                }
                className="text-[11px] font-bold text-white/75 hover:text-white underline cursor-pointer"
              >
                Reset
              </button>
            </div>
            <div className="h-28 rounded-xl bg-slate-900/80 border border-white/15 flex items-center justify-center overflow-hidden p-2">
              <img
                src={draft.loginLogoUrl}
                alt="Website logo preview"
                className="w-20 h-20 rounded-full object-cover ring-2 ring-white/30"
              />
            </div>
            <input
              ref={logoFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadAsset(e.target.files?.[0], 'loginLogoUrl', 512)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => logoFileRef.current?.click()}
              className="w-full py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Upload New Logo</span>
            </button>
            <input
              type="text"
              value={draft.loginLogoUrl.startsWith('data:') ? '' : draft.loginLogoUrl}
              onChange={(e) => setDraft({ ...draft, loginLogoUrl: e.target.value })}
              placeholder={
                draft.loginLogoUrl.startsWith('data:')
                  ? 'Custom uploaded image active'
                  : 'Or paste image URL'
              }
              className="w-full px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
            />
          </div>

          {/* Login Page Background */}
          <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-200">
                Login Background
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft({ ...draft, loginBgUrl: DEFAULT_SITE_CUSTOMIZATION.loginBgUrl })
                }
                className="text-[11px] font-bold text-white/75 hover:text-white underline cursor-pointer"
              >
                Reset
              </button>
            </div>
            <div className="h-28 rounded-xl bg-slate-900/80 border border-white/15 overflow-hidden">
              <img
                src={draft.loginBgUrl}
                alt="Login background preview"
                className="w-full h-full object-cover"
              />
            </div>
            <input
              ref={loginBgFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadAsset(e.target.files?.[0], 'loginBgUrl', 1280)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => loginBgFileRef.current?.click()}
              className="w-full py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Upload Login Wallpaper</span>
            </button>
            <input
              type="text"
              value={draft.loginBgUrl.startsWith('data:') ? '' : draft.loginBgUrl}
              onChange={(e) => setDraft({ ...draft, loginBgUrl: e.target.value })}
              placeholder={
                draft.loginBgUrl.startsWith('data:')
                  ? 'Custom uploaded image active'
                  : 'Or paste image URL'
              }
              className="w-full px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
            />
          </div>

          {/* Inner Portal Background */}
          <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                Inner Site Background
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft({ ...draft, siteBgUrl: DEFAULT_SITE_CUSTOMIZATION.siteBgUrl })
                }
                className="text-[11px] font-bold text-white/75 hover:text-white underline cursor-pointer"
              >
                Reset
              </button>
            </div>
            <div className="h-28 rounded-xl bg-slate-900/80 border border-white/15 overflow-hidden">
              <img
                src={draft.siteBgUrl}
                alt="Inner portal background preview"
                className="w-full h-full object-cover"
              />
            </div>
            <input
              ref={siteBgFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadAsset(e.target.files?.[0], 'siteBgUrl', 1280)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => siteBgFileRef.current?.click()}
              className="w-full py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Upload Site Wallpaper</span>
            </button>
            <input
              type="text"
              value={draft.siteBgUrl.startsWith('data:') ? '' : draft.siteBgUrl}
              onChange={(e) => setDraft({ ...draft, siteBgUrl: e.target.value })}
              placeholder={
                draft.siteBgUrl.startsWith('data:')
                  ? 'Custom uploaded image active'
                  : 'Or paste image URL'
              }
              className="w-full px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
            />
          </div>
        </div>
      )}

      {/* 3. COLORS & LAYOUT */}
      {studioSection === 'theme' && (
        <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-5 space-y-5">
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-white/80">
              Primary Button &amp; Accent Gradient
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-white bg-white/10 px-3 py-2 rounded-xl border border-white/15">
                <span>Start:</span>
                <input
                  type="color"
                  value={draft.accentFrom}
                  onChange={(e) => setDraft({ ...draft, accentFrom: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-white bg-white/10 px-3 py-2 rounded-xl border border-white/15">
                <span>End:</span>
                <input
                  type="color"
                  value={draft.accentTo}
                  onChange={(e) => setDraft({ ...draft, accentTo: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
              </label>
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, accentFrom: preset.from, accentTo: preset.to })
                  }
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white flex items-center gap-2 cursor-pointer"
                >
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{
                      background: `linear-gradient(135deg, ${preset.from}, ${preset.to})`,
                    }}
                  />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <div className="flex justify-between text-xs font-bold text-white/85 mb-1.5">
                <span>Background Darkness Overlay</span>
                <span>{draft.overlayOpacity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={90}
                value={draft.overlayOpacity}
                onChange={(e) =>
                  setDraft({ ...draft, overlayOpacity: Number(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold text-white/85 mb-1.5">
                <span>Card Glass Darkness</span>
                <span>{draft.cardGlassOpacity}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={85}
                value={draft.cardGlassOpacity}
                onChange={(e) =>
                  setDraft({ ...draft, cardGlassOpacity: Number(e.target.value) })
                }
                className="w-full accent-amber-300"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
                Typography Style
              </label>
              <select
                value={draft.fontFamily}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    fontFamily: e.target.value as SiteCustomization['fontFamily'],
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-semibold"
              >
                <option value="modern">Modern Clean (Plus Jakarta Sans)</option>
                <option value="classic">Classic Editorial (Serif)</option>
                <option value="mono">Technical (Monospace)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5">
                Card Corner Roundness
              </label>
              <select
                value={draft.cardCornerRadius}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    cardCornerRadius: e.target.value as SiteCustomization['cardCornerRadius'],
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-semibold"
              >
                <option value="rounded-3xl">Large Rounded (Default)</option>
                <option value="rounded-2xl">Medium Rounded</option>
                <option value="rounded-xl">Compact Sharp</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-white/85 cursor-pointer pt-2 border-t border-white/10">
            <input
              type="checkbox"
              checked={draft.showProfileMenu}
              onChange={(e) => setDraft({ ...draft, showProfileMenu: e.target.checked })}
              className="rounded accent-cyan-300"
            />
            <span>Show Floating Top-Right Profile &amp; Account Menu</span>
          </label>
        </div>
      )}

      {/* 4. CUSTOM BLOCKS & LINKS */}
      {studioSection === 'blocks' && (
        <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h5 className="font-display text-sm sm:text-base font-extrabold text-white">
                Custom Website Cards, Notices &amp; Quick Links
              </h5>
              <p className="text-xs text-white/70">
                Add custom announcements, class schedules, or external resource links on the Login
                screen or Subject Hub.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddBlock}
              className="px-3.5 py-2 rounded-xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/35 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Custom Card</span>
            </button>
          </div>

          {draft.customBlocks.length === 0 ? (
            <div className="rounded-xl bg-white/5 border border-white/10 p-6 text-center text-xs text-white/70">
              No custom cards added yet. Click &ldquo;Add Custom Card&rdquo; to create one.
            </div>
          ) : (
            <div className="space-y-3">
              {draft.customBlocks.map((blk, idx) => (
                <div
                  key={blk.id}
                  className="rounded-xl bg-slate-950/60 border border-white/15 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-amber-200">
                      Custom Card #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBlock(blk.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={blk.badge}
                      onChange={(e) => updateBlock(blk.id, { badge: e.target.value })}
                      placeholder="Badge (e.g., Notice)"
                      className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={blk.title}
                      onChange={(e) => updateBlock(blk.id, { title: e.target.value })}
                      placeholder="Card Title"
                      className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-semibold"
                    />
                    <select
                      value={blk.placement}
                      onChange={(e) =>
                        updateBlock(blk.id, {
                          placement: e.target.value as CustomSiteBlock['placement'],
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-semibold"
                    >
                      <option value="chooser">Show in Subject Hub</option>
                      <option value="login">Show on Login Page</option>
                      <option value="both">Show on Both</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={blk.body}
                    onChange={(e) => updateBlock(blk.id, { body: e.target.value })}
                    placeholder="Card description or notice details..."
                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={blk.linkLabel}
                      onChange={(e) => updateBlock(blk.id, { linkLabel: e.target.value })}
                      placeholder="Button Text (Optional, e.g., Open Timetable)"
                      className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
                    />
                    <input
                      type="text"
                      value={blk.linkUrl}
                      onChange={(e) => updateBlock(blk.id, { linkUrl: e.target.value })}
                      placeholder="Link URL (https://...)"
                      className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. ADVANCED CSS */}
      {studioSection === 'css' && (
        <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h5 className="font-display text-sm sm:text-base font-extrabold text-white">
                Advanced Custom CSS Overrides
              </h5>
              <p className="text-xs text-white/70">
                Write custom CSS rules to modify any spacing, colors, font sizes, or card styles
                globally across the portal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDraft({ ...draft, customCss: '' })}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
            >
              Clear CSS
            </button>
          </div>
          <textarea
            rows={8}
            value={draft.customCss}
            onChange={(e) => setDraft({ ...draft, customCss: e.target.value })}
            placeholder={`/* Example */\n.glass-card {\n  border-color: rgba(252, 211, 77, 0.45);\n}`}
            className="w-full px-4 py-3 rounded-xl bg-slate-950/75 border border-white/25 text-emerald-200 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-cyan-300"
          />
        </div>
      )}
    </form>
  );
}
