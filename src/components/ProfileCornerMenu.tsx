import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronDown,
  ChevronUp,
  Key,
  LogIn,
  LogOut,
  Phone,
  ShieldCheck,
  SlidersVertical,
  User,
  UserPen,
} from 'lucide-react';

interface ProfileCornerMenuProps {
  isAdmin: boolean;
  displayName?: string;
  studentName?: string;
  admissionNo?: string;
  subtitle?: string;
  phone?: string;
  bio?: string;
  profilePhoto?: string;
  logoUrl?: string;
  kusruthiMarks?: number;
  shiftForCalculator?: boolean;
  onEditProfile?: () => void;
  onChangePassword?: () => void;
  onOpenAdminPanel?: () => void;
  onSwitchLogin: () => void;
  onLogout: () => void;
}

export function ProfileCornerMenu({
  isAdmin,
  displayName: explicitDisplayName,
  studentName,
  admissionNo,
  subtitle,
  phone,
  bio,
  profilePhoto,
  logoUrl,
  kusruthiMarks = 0,
  shiftForCalculator = false,
  onEditProfile,
  onChangePassword,
  onOpenAdminPanel,
  onSwitchLogin,
  onLogout,
}: ProfileCornerMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const displayName = isAdmin
    ? explicitDisplayName?.trim() || 'Admin'
    : studentName?.trim() || (admissionNo ? `Student ${admissionNo}` : 'Student');

  const positionClass = shiftForCalculator
    ? 'fixed bottom-4 left-4 sm:left-[288px] z-[45] max-sm:hidden'
    : 'fixed bottom-4 left-4 z-[45]';

  const avatarImage = profilePhoto || '';
  const renderAvatar = (sizeClass: string, iconSizeClass: string) => (
    <div
      className={`${sizeClass} bg-gradient-to-tr from-amber-300 via-pink-500 to-cyan-400 flex items-center justify-center text-slate-950 shadow-lg shrink-0 overflow-hidden`}
    >
      {avatarImage ? (
        <img src={avatarImage} alt={displayName} className="w-full h-full object-cover" />
      ) : isAdmin ? (
        <ShieldCheck className={iconSizeClass} />
      ) : (
        <User className={iconSizeClass} />
      )}
    </div>
  );

  return (
    <div ref={containerRef} className={positionClass}>
      {isOpen && (
        <div className="mb-2.5 w-76 max-w-[calc(100vw-2rem)] rounded-2xl bg-slate-950/92 backdrop-blur-xl border border-white/20 p-4 shadow-2xl space-y-3.5 animate-fade-up">
          {/* Profile Summary */}
          <div className="flex items-start gap-3 pb-3 border-b border-white/15">
            {renderAvatar('w-12 h-12 rounded-xl', 'w-5 h-5')}
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-extrabold text-white truncate">
                {displayName}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    isAdmin
                      ? 'bg-amber-300/20 text-amber-200 border border-amber-300/30'
                      : 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30'
                  }`}
                >
                  {subtitle?.trim() || (isAdmin ? 'Administrator' : 'Student Profile')}
                </span>
                {!isAdmin && admissionNo && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-white/85">
                    Ad. No: {admissionNo}
                  </span>
                )}
              </div>
              {phone?.trim() && (
                <p className="text-[11px] text-white/75 flex items-center gap-1 mt-1.5 truncate">
                  <Phone className="w-3 h-3 shrink-0 text-cyan-300" />
                  <span className="truncate">{phone.trim()}</span>
                </p>
              )}
              {bio?.trim() && (
                <p className="text-[11px] text-white/70 mt-1 line-clamp-2 leading-snug">
                  {bio.trim()}
                </p>
              )}
              {!isAdmin && (
                <p className="text-[11px] font-semibold text-amber-200 flex items-center gap-1 mt-1.5 tabular-nums">
                  <Award className="w-3.5 h-3.5" />
                  <span>MIND YOU LOGIC: {kusruthiMarks} Marks</span>
                </p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2">
            {onEditProfile && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onEditProfile();
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-300/30 text-cyan-100 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
              >
                <UserPen className="w-4 h-4 shrink-0" />
                <span>Edit Profile</span>
              </button>
            )}

            {onChangePassword && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onChangePassword();
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-400/15 hover:bg-emerald-400/25 border border-emerald-300/30 text-emerald-100 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
              >
                <Key className="w-4 h-4 shrink-0" />
                <span>Change Password</span>
              </button>
            )}

            {isAdmin && onOpenAdminPanel && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenAdminPanel();
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/30 text-amber-100 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
              >
                <SlidersVertical className="w-4 h-4 shrink-0" />
                <span>Admin Panel</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onSwitchLogin();
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-sky-400/15 hover:bg-sky-400/25 border border-sky-300/30 text-sky-100 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Login / Switch Account</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onLogout();
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/35 text-rose-100 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="Open Profile, Edit Password and Logout menu"
        className="glass-panel rounded-2xl px-3.5 py-2.5 shadow-2xl border border-white/25 hover:bg-slate-900/85 transition-all flex items-center gap-2.5 cursor-pointer active:scale-95"
      >
        {renderAvatar('w-8 h-8 rounded-xl', 'w-4 h-4')}
        <div className="text-left min-w-0 max-w-[155px]">
          <p className="text-xs font-extrabold text-white truncate leading-tight">
            {displayName}
          </p>
          <p className="text-[10px] font-semibold text-white/70 truncate leading-tight">
            Profile · Password · Logout
          </p>
        </div>
        {isOpen ? (
          <ChevronDown className="w-4 h-4 text-white/75 shrink-0" />
        ) : (
          <ChevronUp className="w-4 h-4 text-white/75 shrink-0" />
        )}
      </button>
    </div>
  );
}
