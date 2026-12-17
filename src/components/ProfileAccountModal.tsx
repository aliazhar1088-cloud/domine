import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Key,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { readAndResizeImageFile } from '../utils/imageUpload';

export interface AccountProfileFormPayload {
  displayName: string;
  className: string;
  phone: string;
  bio: string;
  profilePhoto: string;
}

interface ProfileAccountModalProps {
  isOpen: boolean;
  initialTab: 'profile' | 'password';
  isAdmin: boolean;
  admissionNo?: string;
  initialName: string;
  initialSubtitle: string;
  initialPhone: string;
  initialBio: string;
  initialPhoto: string;
  logoUrl?: string;
  onClose: () => void;
  onSaveProfile: (
    payload: AccountProfileFormPayload
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onSavePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}

export function ProfileAccountModal({
  isOpen,
  initialTab,
  isAdmin,
  admissionNo,
  initialName,
  initialSubtitle,
  initialPhone,
  initialBio,
  initialPhoto,
  logoUrl,
  onClose,
  onSaveProfile,
  onSavePassword,
}: ProfileAccountModalProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'password'>(initialTab);

  // Profile fields
  const [displayName, setDisplayName] = useState(initialName);
  const [subtitle, setSubtitle] = useState(initialSubtitle);
  const [phone, setPhone] = useState(initialPhone);
  const [bio, setBio] = useState(initialBio);
  const [profilePhoto, setProfilePhoto] = useState(initialPhoto);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setDisplayName(initialName);
    setSubtitle(initialSubtitle);
    setPhone(initialPhone);
    setBio(initialBio);
    setProfilePhoto(initialPhoto);
    setProfileError('');
    setProfileSuccess('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrentPass(false);
    setShowNewPass(false);
    setPasswordError('');
    setPasswordSuccess('');
  }, [isOpen, initialTab, initialName, initialSubtitle, initialPhone, initialBio, initialPhoto]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileError('');
    setProfileSuccess('');
    if (!file.type.startsWith('image/')) {
      setProfileError('Please choose an image file.');
      return;
    }
    try {
      const compressed = await readAndResizeImageFile(file, 320, 0.8);
      if (compressed.length > 400_000) {
        const smaller = await readAndResizeImageFile(file, 200, 0.68);
        setProfilePhoto(smaller);
      } else {
        setProfilePhoto(compressed);
      }
    } catch {
      setProfileError('Unable to read this image. Please try another photo.');
    }
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingProfile) return;
    setProfileError('');
    setProfileSuccess('');

    if (!displayName.trim()) {
      setProfileError(isAdmin ? 'Please enter Admin display name.' : 'Please enter your name.');
      return;
    }

    setIsSavingProfile(true);
    const result = await onSaveProfile({
      displayName: displayName.trim(),
      className: subtitle.trim(),
      phone: phone.trim(),
      bio: bio.trim(),
      profilePhoto,
    });
    setIsSavingProfile(false);

    if (!result.ok) {
      setProfileError(result.error);
      return;
    }
    setProfileSuccess('Profile updated and saved in Admin & database.');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPassword) return;
    setPasswordError('');
    setPasswordSuccess('');

    if (!currentPassword.trim()) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (!newPassword.trim()) {
      setPasswordError('Please enter a new password.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }

    setIsSavingPassword(true);
    const result = await onSavePassword(currentPassword.trim(), newPassword.trim());
    setIsSavingPassword(false);

    if (!result.ok) {
      setPasswordError(result.error);
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSuccess('Password updated and saved in Admin & database.');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profileModalTitle"
    >
      <div className="w-full max-w-lg rounded-3xl glass-panel border border-white/25 p-5 sm:p-7 shadow-2xl space-y-5 animate-fade-up my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/15">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-300 via-pink-500 to-cyan-400 flex items-center justify-center text-slate-950 shadow-lg shrink-0 overflow-hidden">
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt={displayName || 'Profile'}
                  className="w-full h-full object-cover"
                />
              ) : isAdmin ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <User className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    isAdmin
                      ? 'bg-amber-300/20 text-amber-200 border border-amber-300/30'
                      : 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30'
                  }`}
                >
                  {isAdmin ? 'Admin Account' : 'Student Account'}
                </span>
                {!isAdmin && admissionNo && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-white">
                    Ad. No: {admissionNo}
                  </span>
                )}
              </div>
              <h2
                id="profileModalTitle"
                className="font-display text-lg sm:text-xl font-extrabold text-white truncate"
              >
                My Profile &amp; Password
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-950/45 p-1.5 border border-white/15">
          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              setProfileError('');
              setProfileSuccess('');
            }}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 shadow-md'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Edit Profile</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('password');
              setPasswordError('');
              setPasswordSuccess('');
            }}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'password'
                ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 text-slate-950 shadow-md'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <Key className="w-4 h-4" />
            <span>Change Password</span>
          </button>
        </div>

        {/* Profile Form */}
        {activeTab === 'profile' && (
          <form onSubmit={handleProfileSubmit} className="space-y-4" noValidate>
            {/* Avatar picker */}
            <div className="flex flex-wrap items-center gap-3.5 rounded-2xl bg-slate-950/45 border border-white/15 p-3.5">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-300 via-pink-500 to-cyan-400 flex items-center justify-center text-slate-950 shadow-lg shrink-0 overflow-hidden">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt="Profile preview"
                    className="w-full h-full object-cover"
                  />
                ) : isAdmin ? (
                  <ShieldCheck className="w-7 h-7" />
                ) : (
                  <User className="w-7 h-7" />
                )}
              </div>
              <div className="flex-1 min-w-[160px] space-y-2">
                <p className="text-xs font-bold text-white/90">Profile Photo (Optional)</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                    id="accountProfilePhotoInput"
                  />
                  <label
                    htmlFor="accountProfilePhotoInput"
                    className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{profilePhoto ? 'Change Photo' : 'Upload Photo'}</span>
                  </label>
                  {profilePhoto && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfilePhoto('');
                        setProfileSuccess('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-xs font-bold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="accountDisplayNameInput"
                  className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                >
                  {isAdmin ? 'Admin Name' : 'Your Name'}
                </label>
                <input
                  id="accountDisplayNameInput"
                  type="text"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (profileError) setProfileError('');
                    if (profileSuccess) setProfileSuccess('');
                  }}
                  placeholder={isAdmin ? 'e.g., Admin' : 'Enter your name'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/55 border border-white/25 text-white placeholder-white/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300"
                />
              </div>

              <div>
                <label
                  htmlFor="accountSubtitleInput"
                  className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                >
                  {isAdmin ? 'Role / Designation' : 'Class / Batch'}
                </label>
                <input
                  id="accountSubtitleInput"
                  type="text"
                  maxLength={60}
                  value={subtitle}
                  onChange={(e) => {
                    setSubtitle(e.target.value);
                    if (profileSuccess) setProfileSuccess('');
                  }}
                  placeholder={isAdmin ? 'e.g., Administrator' : 'e.g., Wafd Batch'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/55 border border-white/25 text-white placeholder-white/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="accountPhoneInput"
                className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
              >
                Phone / Contact (Optional)
              </label>
              <input
                id="accountPhoneInput"
                type="text"
                maxLength={30}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (profileSuccess) setProfileSuccess('');
                }}
                placeholder="Enter phone number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/55 border border-white/25 text-white placeholder-white/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300"
              />
            </div>

            <div>
              <label
                htmlFor="accountBioInput"
                className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
              >
                About / Bio (Optional)
              </label>
              <textarea
                id="accountBioInput"
                rows={2}
                maxLength={240}
                value={bio}
                onChange={(e) => {
                  setBio(e.target.value);
                  if (profileSuccess) setProfileSuccess('');
                }}
                placeholder="Write a short note about yourself..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/55 border border-white/25 text-white placeholder-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-300"
              />
            </div>

            {profileError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-500/30 border border-rose-300/40 px-3.5 py-2.5 text-xs font-semibold text-rose-100 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{profileError}</span>
              </div>
            )}

            {profileSuccess && (
              <div className="rounded-xl bg-emerald-400/25 border border-emerald-300/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-100 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                <span>{profileSuccess}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-bold text-white cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSavingProfile}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
              >
                {isSavingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        )}

        {/* Password Form */}
        {activeTab === 'password' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
            <p className="text-xs text-white/75 rounded-xl bg-slate-950/40 border border-white/15 px-3.5 py-2.5">
              Update your password here. Your new password is stored securely in the database and synced with Admin.
            </p>

            <div>
              <label
                htmlFor="accountCurrentPasswordInput"
                className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
              >
                Current Password
              </label>
              <div className="relative">
                <input
                  id="accountCurrentPasswordInput"
                  type={showCurrentPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                    if (passwordSuccess) setPasswordSuccess('');
                  }}
                  placeholder="Enter current password"
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-slate-950/55 border border-white/25 text-white placeholder-white/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass((prev) => !prev)}
                  aria-label={showCurrentPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center cursor-pointer"
                >
                  {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="accountNewPasswordInput"
                className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="accountNewPasswordInput"
                  type={showNewPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                    if (passwordSuccess) setPasswordSuccess('');
                  }}
                  placeholder="Enter new password"
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-slate-950/55 border border-white/25 text-white placeholder-white/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((prev) => !prev)}
                  aria-label={showNewPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center cursor-pointer"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="accountConfirmPasswordInput"
                className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="accountConfirmPasswordInput"
                type={showNewPass ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (passwordError) setPasswordError('');
                  if (passwordSuccess) setPasswordSuccess('');
                }}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/55 border border-white/25 text-white placeholder-white/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
            </div>

            {passwordError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-500/30 border border-rose-300/40 px-3.5 py-2.5 text-xs font-semibold text-rose-100 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            {passwordSuccess && (
              <div className="rounded-xl bg-emerald-400/25 border border-emerald-300/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-100 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-bold text-white cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSavingPassword}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
              >
                {isSavingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
