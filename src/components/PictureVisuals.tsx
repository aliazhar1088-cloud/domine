import React from 'react';

export type PictureKey =
  | 'apple'
  | 'ball'
  | 'cat'
  | 'dog'
  | 'elephant'
  | 'fish'
  | 'grapes'
  | 'hat'
  | 'icecream'
  | 'jug'
  | 'kite'
  | 'lion'
  | 'moon'
  | 'nest'
  | 'orange'
  | 'pencil'
  | 'queen'
  | 'rabbit'
  | 'sun'
  | 'tree'
  | 'umbrella'
  | 'van'
  | 'watch'
  | 'xylophone'
  | 'yacht'
  | 'zebra'
  | 'banana'
  | 'mango'
  | 'milk'
  | 'bread'
  | 'water'
  | 'house'
  | 'bed'
  | 'chair'
  | 'family'
  | 'mother'
  | 'father'
  | 'book'
  | 'bag'
  | 'teacher'
  | 'school'
  | 'flower'
  | 'rain'
  | 'cloud'
  | 'star'
  | 'mountain'
  | 'bird'
  | 'cow'
  | 'run'
  | 'walk'
  | 'read'
  | 'write'
  | 'eat'
  | 'drink'
  | 'sleep'
  | 'play'
  | 'smile'
  | 'help'
  | 'big-small'
  | 'hot-cold'
  | 'fast-slow'
  | 'happy-sad'
  | 'day-night'
  | 'prep-in'
  | 'prep-on'
  | 'prep-under'
  | 'prep-near'
  | 'tea'
  | 'cafe'
  | 'bridge'
  | 'clock'
  | 'mic-wave';

interface PictureCardSvgProps {
  picture: PictureKey;
  colorHex?: string;
  numberLabel?: string;
  className?: string;
}

export function PictureIllustration({
  picture,
  colorHex,
  numberLabel,
  className = 'w-full h-full',
}: PictureCardSvgProps) {
  if (numberLabel) {
    return (
      <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
        <rect x="6" y="6" width="108" height="78" rx="18" fill="#0f172a" stroke="#38bdf8" strokeWidth="3" />
        <text
          x="60"
          y="58"
          textAnchor="middle"
          fill="#fbbf24"
          fontSize="40"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          {numberLabel}
        </text>
      </svg>
    );
  }

  if (colorHex) {
    return (
      <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
        <rect x="8" y="8" width="104" height="74" rx="18" fill="#ffffff" fillOpacity="0.12" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="2" />
        <path
          d="M60 18 C78 18, 92 32, 92 48 C92 64, 78 74, 60 74 C42 74, 28 64, 28 48 C28 32, 42 18, 60 18 Z"
          fill={colorHex}
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="2.5"
        />
        <ellipse cx="48" cy="34" rx="9" ry="5" fill="#ffffff" fillOpacity="0.4" transform="rotate(-25 48 34)" />
      </svg>
    );
  }

  switch (picture) {
    case 'apple':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M60 22 C63 14, 74 10, 80 15 C76 22, 68 25, 60 22 Z" fill="#22c55e" />
          <path d="M60 24 L60 13" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M60 27 C42 20, 28 36, 31 56 C33 72, 45 81, 56 78 C59 77, 61 77, 64 78 C75 81, 87 72, 89 56 C92 36, 78 20, 60 27 Z" fill="#ef4444" />
          <ellipse cx="45" cy="41" rx="5" ry="9" fill="#fca5a5" fillOpacity="0.55" transform="rotate(-20 45 41)" />
        </svg>
      );

    case 'ball':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="60" cy="45" r="30" fill="#fbbf24" stroke="#f8fafc" strokeWidth="2.5" />
          <path d="M60 15 A30 30 0 0 1 88 55 L60 45 Z" fill="#ef4444" />
          <path d="M60 15 A30 30 0 0 0 32 55 L60 45 Z" fill="#3b82f6" />
          <circle cx="60" cy="45" r="7" fill="#ffffff" />
        </svg>
      );

    case 'cat':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="35,34 41,14 54,28" fill="#fb923c" />
          <polygon points="85,34 79,14 66,28" fill="#fb923c" />
          <circle cx="60" cy="48" r="24" fill="#fb923c" />
          <circle cx="51" cy="44" r="3.5" fill="#0f172a" />
          <circle cx="69" cy="44" r="3.5" fill="#0f172a" />
          <polygon points="57,51 63,51 60,55" fill="#be123c" />
          <path d="M54 58 Q60 63 66 58" stroke="#0f172a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M30 48 L43 49 M30 54 L43 53 M90 48 L77 49 M90 54 L77 53" stroke="#7c2d12" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'dog':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <ellipse cx="33" cy="45" rx="10" ry="18" fill="#78350f" transform="rotate(14 33 45)" />
          <ellipse cx="87" cy="45" rx="10" ry="18" fill="#78350f" transform="rotate(-14 87 45)" />
          <circle cx="60" cy="47" r="23" fill="#d97706" />
          <ellipse cx="60" cy="56" rx="12" ry="9" fill="#fde68a" />
          <circle cx="51" cy="41" r="3.5" fill="#0f172a" />
          <circle cx="69" cy="41" r="3.5" fill="#0f172a" />
          <ellipse cx="60" cy="52" rx="4.5" ry="3.2" fill="#0f172a" />
          <path d="M55 61 Q60 66 65 61" stroke="#78350f" strokeWidth="2.2" fill="none" />
        </svg>
      );

    case 'elephant':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <ellipse cx="30" cy="44" rx="14" ry="20" fill="#94a3b8" />
          <ellipse cx="90" cy="44" rx="14" ry="20" fill="#94a3b8" />
          <circle cx="60" cy="44" r="22" fill="#cbd5e1" />
          <path d="M56 50 Q55 72 68 74" stroke="#cbd5e1" strokeWidth="9" fill="none" strokeLinecap="round" />
          <circle cx="51" cy="39" r="3" fill="#0f172a" />
          <circle cx="69" cy="39" r="3" fill="#0f172a" />
          <path d="M47 55 Q42 62 46 65" stroke="#ffffff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M73 55 Q78 62 74 65" stroke="#ffffff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </svg>
      );

    case 'fish':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="82,45 104,27 104,63" fill="#f97316" />
          <ellipse cx="56" cy="45" rx="30" ry="19" fill="#38bdf8" />
          <path d="M48 27 Q60 15 68 28" fill="#f97316" />
          <circle cx="38" cy="41" r="3.5" fill="#0f172a" />
          <path d="M35 51 Q41 55 46 51" stroke="#0f172a" strokeWidth="2" fill="none" />
          <path d="M56 33 Q61 45 56 57 M66 35 Q71 45 66 55" stroke="#bae6fd" strokeWidth="2" fill="none" />
        </svg>
      );

    case 'grapes':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M60 14 L60 26" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M60 19 C70 12, 79 16, 77 24 C69 26, 62 23, 60 19 Z" fill="#22c55e" />
          {[
            [47, 34], [60, 34], [73, 34],
            [52, 47], [65, 47],
            [58, 60], [60, 72],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="9" fill="#9333ea" stroke="#d8b4fe" strokeWidth="1.5" />
          ))}
        </svg>
      );

    case 'hat':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M38 56 L44 24 C45 20, 75 20, 76 24 L82 56 Z" fill="#2563eb" />
          <rect x="39" y="47" width="42" height="7" fill="#fbbf24" />
          <ellipse cx="60" cy="59" rx="38" ry="10" fill="#1d4ed8" />
        </svg>
      );

    case 'icecream':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="43,43 77,43 60,82" fill="#f59e0b" />
          <circle cx="52" cy="36" r="13" fill="#f472b6" />
          <circle cx="68" cy="36" r="13" fill="#fef08a" />
          <circle cx="60" cy="24" r="12" fill="#34d399" />
          <circle cx="60" cy="11" r="4.5" fill="#ef4444" />
        </svg>
      );

    case 'jug':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M74 32 C92 32, 92 60, 74 60" stroke="#38bdf8" strokeWidth="5" fill="none" />
          <path d="M40 22 L76 22 L80 68 C80 74, 36 74, 36 68 Z" fill="#0284c7" stroke="#bae6fd" strokeWidth="2" />
          <path d="M40 46 Q58 40 76 46 L78 66 Q58 72 38 66 Z" fill="#38bdf8" fillOpacity="0.65" />
        </svg>
      );

    case 'kite':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="60,12 88,40 60,68 32,40" fill="#f43f5e" stroke="#ffffff" strokeWidth="2" />
          <polygon points="60,12 88,40 60,40" fill="#fbbf24" />
          <polygon points="32,40 60,40 60,68" fill="#38bdf8" />
          <path d="M60 68 Q68 76 58 83" stroke="#fde047" strokeWidth="2.5" fill="none" />
        </svg>
      );

    case 'lion':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="60" cy="45" r="30" fill="#b45309" />
          <circle cx="60" cy="45" r="20" fill="#fbbf24" />
          <circle cx="44" cy="29" r="6" fill="#fbbf24" />
          <circle cx="76" cy="29" r="6" fill="#fbbf24" />
          <circle cx="53" cy="42" r="3" fill="#0f172a" />
          <circle cx="67" cy="42" r="3" fill="#0f172a" />
          <polygon points="56,49 64,49 60,54" fill="#78350f" />
          <path d="M54 57 Q60 62 66 57" stroke="#78350f" strokeWidth="2" fill="none" />
        </svg>
      );

    case 'moon':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M68 15 A30 30 0 1 0 92 58 A23 23 0 1 1 68 15 Z" fill="#fde047" />
          <polygon points="84,22 86,27 91,27 87,30 89,35 84,32 79,35 81,30 77,27 82,27" fill="#fef9c3" />
        </svg>
      );

    case 'nest':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <ellipse cx="48" cy="40" rx="8" ry="11" fill="#e0f2fe" />
          <ellipse cx="62" cy="39" rx="8" ry="11" fill="#bae6fd" />
          <ellipse cx="74" cy="41" rx="8" ry="11" fill="#e0f2fe" />
          <path d="M26 46 Q60 80 94 46 Q90 74 60 76 Q30 74 26 46 Z" fill="#92400e" stroke="#d97706" strokeWidth="2" />
        </svg>
      );

    case 'orange':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M60 22 C66 12, 78 13, 81 21 C72 25, 65 24, 60 22 Z" fill="#22c55e" />
          <circle cx="60" cy="50" r="27" fill="#f97316" />
          <circle cx="49" cy="38" r="5" fill="#fed7aa" fillOpacity="0.55" />
        </svg>
      );

    case 'pencil':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <g transform="rotate(-30 60 45)">
            <rect x="26" y="36" width="56" height="18" fill="#facc15" />
            <rect x="20" y="36" width="8" height="18" rx="3" fill="#f472b6" />
            <polygon points="82,36 102,45 82,54" fill="#fde68a" />
            <polygon points="94,41.5 102,45 94,48.5" fill="#0f172a" />
          </g>
        </svg>
      );

    case 'queen':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="24,62 28,28 46,45 60,20 74,45 92,28 96,62" fill="#facc15" stroke="#fef08a" strokeWidth="2" />
          <rect x="24" y="62" width="72" height="10" rx="4" fill="#eab308" />
          <circle cx="60" cy="20" r="4" fill="#ef4444" />
          <circle cx="28" cy="28" r="4" fill="#38bdf8" />
          <circle cx="92" cy="28" r="4" fill="#38bdf8" />
        </svg>
      );

    case 'rabbit':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <ellipse cx="48" cy="25" rx="7" ry="18" fill="#f8fafc" />
          <ellipse cx="72" cy="25" rx="7" ry="18" fill="#f8fafc" />
          <ellipse cx="48" cy="26" rx="3.5" ry="12" fill="#fbcfe8" />
          <ellipse cx="72" cy="26" rx="3.5" ry="12" fill="#fbcfe8" />
          <circle cx="60" cy="54" r="22" fill="#f8fafc" />
          <circle cx="52" cy="50" r="3" fill="#0f172a" />
          <circle cx="68" cy="50" r="3" fill="#0f172a" />
          <polygon points="57,56 63,56 60,60" fill="#ec4899" />
        </svg>
      );

    case 'sun':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="60"
              y1="45"
              x2="60"
              y2="10"
              stroke="#fbbf24"
              strokeWidth="4.5"
              strokeLinecap="round"
              transform={`rotate(${deg} 60 45)`}
            />
          ))}
          <circle cx="60" cy="45" r="21" fill="#fde047" stroke="#f59e0b" strokeWidth="2.5" />
        </svg>
      );

    case 'tree':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="53" y="48" width="14" height="30" rx="3" fill="#92400e" />
          <circle cx="60" cy="34" r="21" fill="#22c55e" />
          <circle cx="44" cy="43" r="15" fill="#16a34a" />
          <circle cx="76" cy="43" r="15" fill="#16a34a" />
        </svg>
      );

    case 'umbrella':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M60 15 L60 68 C60 76, 70 76, 70 69" stroke="#e2e8f0" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M24 46 A36 30 0 0 1 96 46 Z" fill="#ec4899" />
          <path d="M44 46 A16 30 0 0 1 76 46 Z" fill="#fbbf24" />
        </svg>
      );

    case 'van':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M20 58 L20 30 C20 26, 24 24, 28 24 L75 24 L96 40 L98 58 Z" fill="#38bdf8" />
          <rect x="28" y="30" width="22" height="14" rx="3" fill="#e0f2fe" />
          <polygon points="56,30 74,30 85,42 56,42" fill="#e0f2fe" />
          <circle cx="38" cy="61" r="9" fill="#0f172a" stroke="#cbd5e1" strokeWidth="2.5" />
          <circle cx="82" cy="61" r="9" fill="#0f172a" stroke="#cbd5e1" strokeWidth="2.5" />
        </svg>
      );

    case 'watch':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="49" y="10" width="22" height="70" rx="5" fill="#334155" />
          <circle cx="60" cy="45" r="21" fill="#f8fafc" stroke="#f59e0b" strokeWidth="4" />
          <line x1="60" y1="45" x2="60" y2="31" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <line x1="60" y1="45" x2="70" y2="45" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'xylophone':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          {[
            { x: 22, h: 52, c: '#ef4444' },
            { x: 37, h: 46, c: '#f97316' },
            { x: 52, h: 40, c: '#eab308' },
            { x: 67, h: 34, c: '#22c55e' },
            { x: 82, h: 28, c: '#3b82f6' },
          ].map((bar, idx) => (
            <rect key={idx} x={bar.x} y={45 - bar.h / 2} width="11" height={bar.h} rx="4" fill={bar.c} />
          ))}
        </svg>
      );

    case 'yacht':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="60,14 60,52 90,52" fill="#f8fafc" />
          <polygon points="56,22 56,52 34,52" fill="#fde047" />
          <polygon points="24,56 96,56 84,72 34,72" fill="#0284c7" />
          <path d="M18 75 Q36 69 54 75 T90 75 T104 75" stroke="#38bdf8" strokeWidth="3" fill="none" />
        </svg>
      );

    case 'zebra':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="38,34 45,14 55,28" fill="#f8fafc" />
          <polygon points="82,34 75,14 65,28" fill="#f8fafc" />
          <circle cx="60" cy="48" r="23" fill="#f8fafc" />
          <path d="M40 38 L52 44 M80 38 L68 44 M42 52 L52 54 M78 52 L68 54" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
          <circle cx="51" cy="44" r="3" fill="#0f172a" />
          <circle cx="69" cy="44" r="3" fill="#0f172a" />
          <ellipse cx="60" cy="60" rx="10" ry="7" fill="#cbd5e1" />
        </svg>
      );

    case 'banana':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M28 60 C46 74, 82 64, 92 24 C80 48, 52 58, 30 52 Z" fill="#fde047" stroke="#eab308" strokeWidth="2" />
          <path d="M89 22 L94 18" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'mango':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M62 18 C72 11, 84 15, 82 23 C73 25, 65 22, 62 18 Z" fill="#22c55e" />
          <path d="M58 22 C80 22, 90 42, 78 64 C66 80, 42 78, 35 60 C28 42, 42 22, 58 22 Z" fill="#fbbf24" />
        </svg>
      );

    case 'milk':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="44,18 76,18 80,32 80,74 40,74 40,32" fill="#f8fafc" stroke="#38bdf8" strokeWidth="2.5" />
          <rect x="44" y="42" width="32" height="18" fill="#38bdf8" fillOpacity="0.3" />
        </svg>
      );

    case 'bread':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M32 38 C24 22, 96 22, 88 38 L85 72 L35 72 Z" fill="#d97706" />
          <path d="M38 40 C34 28, 86 28, 82 40 L80 68 L40 68 Z" fill="#fde68a" />
        </svg>
      );

    case 'water':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M60 14 C75 34, 84 48, 84 58 A24 24 0 1 1 36 58 C36 48, 45 34, 60 14 Z" fill="#38bdf8" />
          <path d="M47 52 C47 62, 53 68, 60 69" stroke="#e0f2fe" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </svg>
      );

    case 'house':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="60,14 22,44 98,44" fill="#ef4444" />
          <rect x="30" y="44" width="60" height="34" fill="#fef3c7" />
          <rect x="52" y="54" width="16" height="24" fill="#92400e" />
          <rect x="35" y="52" width="12" height="12" fill="#38bdf8" />
        </svg>
      );

    case 'bed':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="20" y="34" width="8" height="40" fill="#78350f" />
          <rect x="92" y="46" width="8" height="28" fill="#78350f" />
          <rect x="28" y="48" width="64" height="18" fill="#38bdf8" />
          <rect x="30" y="40" width="18" height="10" rx="4" fill="#f8fafc" />
        </svg>
      );

    case 'chair':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="42" y="18" width="36" height="28" rx="4" fill="#f59e0b" />
          <rect x="38" y="46" width="44" height="8" rx="3" fill="#d97706" />
          <rect x="40" y="54" width="7" height="22" fill="#92400e" />
          <rect x="73" y="54" width="7" height="22" fill="#92400e" />
        </svg>
      );

    case 'family':
    case 'mother':
    case 'father':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="42" cy="33" r="10" fill="#fbbf24" />
          <path d="M28 72 C28 52, 56 52, 56 72 Z" fill="#ec4899" />
          <circle cx="78" cy="31" r="10" fill="#fde68a" />
          <path d="M64 72 C64 50, 92 50, 92 72 Z" fill="#3b82f6" />
          <circle cx="60" cy="48" r="7" fill="#fed7aa" />
          <path d="M51 74 C51 60, 69 60, 69 74 Z" fill="#22c55e" />
        </svg>
      );

    case 'book':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M22 24 Q42 18 60 28 L60 72 Q42 64 22 68 Z" fill="#f8fafc" stroke="#3b82f6" strokeWidth="3" />
          <path d="M98 24 Q78 18 60 28 L60 72 Q78 64 98 68 Z" fill="#e0f2fe" stroke="#3b82f6" strokeWidth="3" />
        </svg>
      );

    case 'bag':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M46 22 A14 14 0 0 1 74 22" stroke="#fbbf24" strokeWidth="5" fill="none" />
          <rect x="32" y="24" width="56" height="52" rx="14" fill="#2563eb" />
          <rect x="40" y="46" width="40" height="20" rx="6" fill="#f97316" />
        </svg>
      );

    case 'teacher':
    case 'school':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="18" y="20" width="84" height="50" rx="6" fill="#065f46" stroke="#b45309" strokeWidth="5" />
          <text x="60" y="51" textAnchor="middle" fill="#fef08a" fontSize="22" fontWeight="800">
            A B C
          </text>
        </svg>
      );

    case 'flower':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="57" y="45" width="6" height="32" fill="#22c55e" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <circle
              key={deg}
              cx="60"
              cy="22"
              r="11"
              fill="#f472b6"
              transform={`rotate(${deg} 60 36)`}
            />
          ))}
          <circle cx="60" cy="36" r="10" fill="#fbbf24" />
        </svg>
      );

    case 'rain':
    case 'cloud':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="45" cy="40" r="15" fill="#e2e8f0" />
          <circle cx="62" cy="34" r="18" fill="#f8fafc" />
          <circle cx="77" cy="42" r="14" fill="#e2e8f0" />
          <rect x="34" y="40" width="52" height="16" rx="8" fill="#f8fafc" />
          {picture === 'rain' && (
            <>
              <line x1="42" y1="62" x2="37" y2="74" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="60" y1="62" x2="55" y2="74" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="78" y1="62" x2="73" y2="74" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
            </>
          )}
        </svg>
      );

    case 'star':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon
            points="60,12 69,34 93,34 73,48 81,72 60,57 39,72 47,48 27,34 51,34"
            fill="#fbbf24"
            stroke="#fef08a"
            strokeWidth="2"
          />
        </svg>
      );

    case 'mountain':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="16,74 52,20 88,74" fill="#475569" />
          <polygon points="44,32 52,20 60,32 52,29" fill="#f8fafc" />
          <polygon points="54,74 80,32 106,74" fill="#334155" />
        </svg>
      );

    case 'bird':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <ellipse cx="58" cy="48" rx="22" ry="16" fill="#38bdf8" />
          <circle cx="76" cy="36" r="11" fill="#38bdf8" />
          <polygon points="86,34 98,38 86,42" fill="#f59e0b" />
          <circle cx="79" cy="34" r="2.5" fill="#0f172a" />
          <path d="M44 45 Q55 32 66 47 Z" fill="#0284c7" />
        </svg>
      );

    case 'cow':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <ellipse cx="34" cy="34" rx="8" ry="5" fill="#f8fafc" />
          <ellipse cx="86" cy="34" rx="8" ry="5" fill="#f8fafc" />
          <rect x="38" y="26" width="44" height="40" rx="16" fill="#f8fafc" />
          <circle cx="50" cy="41" r="3" fill="#0f172a" />
          <circle cx="70" cy="41" r="3" fill="#0f172a" />
          <ellipse cx="60" cy="58" rx="16" ry="10" fill="#fbcfe8" />
        </svg>
      );

    case 'prep-in':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="60" cy="38" r="14" fill="#ef4444" />
          <path d="M30 42 L90 42 L82 76 L38 76 Z" fill="#d97706" fillOpacity="0.85" stroke="#fef08a" strokeWidth="2.5" />
        </svg>
      );

    case 'prep-on':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="60" cy="27" r="13" fill="#ef4444" />
          <rect x="34" y="40" width="52" height="36" rx="4" fill="#d97706" stroke="#fef08a" strokeWidth="2.5" />
        </svg>
      );

    case 'prep-under':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="26" y="24" width="68" height="10" rx="3" fill="#92400e" />
          <rect x="32" y="34" width="7" height="42" fill="#78350f" />
          <rect x="81" y="34" width="7" height="42" fill="#78350f" />
          <circle cx="60" cy="63" r="12" fill="#ef4444" />
        </svg>
      );

    case 'prep-near':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="26" y="36" width="38" height="38" rx="4" fill="#d97706" stroke="#fef08a" strokeWidth="2" />
          <circle cx="84" cy="61" r="13" fill="#ef4444" />
        </svg>
      );

    case 'big-small':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="42" cy="45" r="24" fill="#38bdf8" />
          <circle cx="88" cy="56" r="10" fill="#fbbf24" />
        </svg>
      );

    case 'hot-cold':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <path d="M40 24 C50 38, 52 54, 40 66 C28 54, 30 38, 40 24 Z" fill="#ef4444" />
          <circle cx="80" cy="48" r="16" fill="#38bdf8" />
          <line x1="80" y1="26" x2="80" y2="70" stroke="#e0f2fe" strokeWidth="2.5" />
          <line x1="58" y1="48" x2="102" y2="48" stroke="#e0f2fe" strokeWidth="2.5" />
        </svg>
      );

    case 'fast-slow':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <polygon points="24,35 58,35 50,24 72,40 50,56 58,45 24,45" fill="#22c55e" />
          <ellipse cx="86" cy="64" rx="14" ry="9" fill="#f59e0b" />
        </svg>
      );

    case 'happy-sad':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="40" cy="45" r="19" fill="#fde047" />
          <circle cx="34" cy="40" r="2.5" fill="#0f172a" />
          <circle cx="46" cy="40" r="2.5" fill="#0f172a" />
          <path d="M33 50 Q40 58 47 50" stroke="#0f172a" strokeWidth="2.5" fill="none" />
          <circle cx="82" cy="45" r="19" fill="#93c5fd" />
          <circle cx="76" cy="40" r="2.5" fill="#0f172a" />
          <circle cx="88" cy="40" r="2.5" fill="#0f172a" />
          <path d="M75 56 Q82 48 89 56" stroke="#0f172a" strokeWidth="2.5" fill="none" />
        </svg>
      );

    case 'day-night':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="14" y="14" width="46" height="62" rx="10" fill="#38bdf8" />
          <circle cx="37" cy="42" r="12" fill="#fde047" />
          <rect x="60" y="14" width="46" height="62" rx="10" fill="#1e293b" />
          <path d="M84 28 A12 12 0 1 0 95 45 A9 9 0 1 1 84 28 Z" fill="#fef08a" />
        </svg>
      );

    case 'tea':
    case 'cafe':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <ellipse cx="58" cy="68" rx="34" ry="8" fill="#e2e8f0" />
          <path d="M34 38 L82 38 L76 64 C74 68, 42 68, 40 64 Z" fill="#f8fafc" stroke="#38bdf8" strokeWidth="2.5" />
          <path d="M80 43 C93 43, 93 58, 78 58" stroke="#f8fafc" strokeWidth="4" fill="none" />
          <path d="M46 28 Q43 21 48 16 M58 26 Q55 19 60 14 M70 28 Q67 21 72 16" stroke="#fde047" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );

    case 'bridge':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="24" y="22" width="14" height="52" fill="#94a3b8" />
          <rect x="82" y="22" width="14" height="52" fill="#94a3b8" />
          <polygon points="22,22 31,10 40,22" fill="#38bdf8" />
          <polygon points="80,22 89,10 98,22" fill="#38bdf8" />
          <path d="M12 56 L108 56" stroke="#fbbf24" strokeWidth="4" />
          <path d="M38 30 Q60 52 82 30" stroke="#e2e8f0" strokeWidth="2.5" fill="none" />
          <path d="M14 74 Q36 68 60 74 T106 74" stroke="#38bdf8" strokeWidth="3" fill="none" />
        </svg>
      );

    case 'clock':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="44" y="16" width="32" height="62" rx="4" fill="#d97706" />
          <polygon points="44,16 60,4 76,16" fill="#334155" />
          <circle cx="60" cy="40" r="12" fill="#fef9c3" stroke="#78350f" strokeWidth="2.5" />
          <line x1="60" y1="40" x2="60" y2="32" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="60" y1="40" x2="67" y2="40" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'mic-wave':
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <rect x="51" y="16" width="18" height="32" rx="9" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="2" />
          <path d="M41 40 C41 55, 79 55, 79 40" stroke="#fbbf24" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <line x1="60" y1="52" x2="60" y2="70" stroke="#fbbf24" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="46" y1="70" x2="74" y2="70" stroke="#fbbf24" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M24 32 Q18 42 24 52 M96 32 Q102 42 96 52" stroke="#34d399" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );

    default:
      // Action icons (run, walk, read, write, eat, drink, sleep, play, smile, help)
      return (
        <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
          <circle cx="60" cy="24" r="11" fill="#fbbf24" />
          <path d="M40 52 C40 38, 80 38, 80 52 L75 74 L45 74 Z" fill="#38bdf8" />
          <circle cx="56" cy="22" r="1.8" fill="#0f172a" />
          <circle cx="64" cy="22" r="1.8" fill="#0f172a" />
          <path d="M55 27 Q60 31 65 27" stroke="#0f172a" strokeWidth="1.8" fill="none" />
        </svg>
      );
  }
}
