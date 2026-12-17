import type {
  AdabChapter,
  AdabPhoto,
  AdminMessage,
  AdminProfile,
  AdmissionRecord,
  CustomSiteBlock,
  CustomSubject,
  CustomSubjectSection,
  EnglishChapter,
  FioQuestion,
  HiddenSubjects,
  KusruthiQuestion,
  MathsUnit,
  MathsUnitPhoto,
  PortalData,
  SiteCustomization,
  StudentMessage,
} from '../types/portal';

export const DEFAULT_ADMIN_KEY = 'wafd@2026';

export const DEFAULT_ADMIN_PROFILE: AdminProfile = {
  displayName: 'Admin',
  roleTitle: 'Administrator',
  phone: '',
  bio: '',
  profilePhoto: '',
  profileUpdatedAt: '',
  passwordUpdatedAt: '',
};

export const DEFAULT_SITE_CUSTOMIZATION: SiteCustomization = {
  portalName: 'Wafd Portal',
  loginSubtitle: 'Enter your Admission No & Password to unlock study materials',
  loginButtonText: 'Unlock Portal',
  welcomePrefix: 'Welcome,',
  chooserBadgeText: 'Choose Your Subject',
  loginLogoUrl: '/assets/aistudio/wafd_logo_aa791aab.png',
  loginBgUrl: '/assets/aistudio/image_235301b0.png',
  siteBgUrl: '/assets/aistudio/image_235301b0.png',
  overlayOpacity: 36,
  cardGlassOpacity: 36,
  accentFrom: '#22d3ee',
  accentTo: '#6366f1',
  cardCornerRadius: 'rounded-3xl',
  fontFamily: 'modern',
  announcementBanner: '',
  showAnnouncementOnLogin: false,
  footerNote: 'Wafd Study Portal',
  outOfSyllabusTitle: 'Out of Syllabus',
  englishTitle: 'English',
  englishSubtitle: 'Chapters, PDF pages, meanings & phrases',
  mathsTitle: 'Mathematics',
  mathsSubtitle: 'Units, textbook PDFs & solutions',
  adabTitle: 'Adab',
  adabSubtitle: 'Chapters & PDF pages',
  showProfileMenu: true,
  customBlocks: [],
  customCss: '',
  updatedAt: '',
};

export const DEFAULT_SCIENCE_SUBJECT: CustomSubject = {
  id: 'subject-science',
  name: 'Science',
  sections: [
    {
      id: 'science-ch-1',
      label: 'Chapter 1',
      title: 'Science Chapter 1',
      summary: 'Upload Science notes, photos, or PDF pages from the Admin Panel.',
      notes: '',
      pdfName: '',
      photos: [],
      hidden: false,
    },
  ],
};

export const UNIT_BOX_THEMES = [
  { pill: 'bg-cyan-400/20 text-cyan-200 border border-cyan-300/35' },
  { pill: 'bg-indigo-400/20 text-indigo-200 border border-indigo-300/35' },
  { pill: 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/35' },
  { pill: 'bg-amber-400/20 text-amber-200 border border-amber-300/35' },
  { pill: 'bg-rose-400/20 text-rose-200 border border-rose-300/35' },
  { pill: 'bg-violet-400/20 text-violet-200 border border-violet-300/35' },
];

export const CHAPTER_BOX_THEMES = [
  { pill: 'bg-amber-400/20 text-amber-200 border border-amber-300/35' },
  { pill: 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/35' },
  { pill: 'bg-sky-400/20 text-sky-200 border border-sky-300/35' },
  { pill: 'bg-fuchsia-400/20 text-fuchsia-200 border border-fuchsia-300/35' },
  { pill: 'bg-teal-400/20 text-teal-200 border border-teal-300/35' },
];

export const DEFAULT_DATA: PortalData = {
  maths: [
    {
      id: 'maths-intro',
      unitLabel: 'Introduction',
      title: 'Maths Introduction',
      category: 'Overview',
      tag: 'Introduction',
      summary: 'Foundational concepts, overview notes, and PDF pages for Mathematics.',
      notes: '',
      pdfName: '',
      photos: [],
      solutionPdfName: '',
      solutionPhotos: [],
      figureItOutQuestions: [],
      hidden: false,
    },
    {
      id: 'maths-unit-1',
      unitLabel: 'Unit 1',
      title: 'Unit 1 — Numbers & Operations',
      category: 'Arithmetic',
      tag: 'Unit 1',
      summary: 'Study textbook PDFs and view step-by-step solutions.',
      notes: '',
      pdfName: '',
      photos: [],
      solutionPdfName: '',
      solutionPhotos: [],
      figureItOutQuestions: [],
      hidden: false,
    },
  ],
  english: [
    {
      id: 'eng-ch-1',
      chapterLabel: 'Chapter 1',
      title: 'Chapter 1 — Reading & Vocabulary',
      tag: 'Chapter 1',
      summary: 'Word meanings, useful phrases, and chapter PDF pages.',
      notes: '',
      pdfName: '',
      photos: [],
      wordMeanings: [],
      phrases: [],
      hidden: false,
    },
  ],
  adabChapters: [
    {
      id: 'adab-ch-1',
      chapterNumber: 1,
      chapterLabel: 'Chapter 1',
      title: 'Adab Chapter 1',
      summary: 'Adab lessons and uploaded PDF pages.',
      pdfName: '',
      photos: [],
      hidden: false,
    },
  ],
  customSubjects: [DEFAULT_SCIENCE_SUBJECT],
  admissionNumbers: [],
  messages: [],
  studentMessages: [],
  kusruthiQuestions: [],
  adabPhotos: [],
  hiddenSubjects: {
    outOfSyllabus: false,
    englishCourse: false,
    kusruthiQuestions: false,
    english: false,
    maths: false,
    adab: false,
    custom: {},
  },
  adminKey: DEFAULT_ADMIN_KEY,
  adminProfile: { ...DEFAULT_ADMIN_PROFILE },
  siteCustomization: { ...DEFAULT_SITE_CUSTOMIZATION },
  scienceSeeded: true,
};

export function compareAdmissionNumbers(a: string, b: string): number {
  return String(a || '').localeCompare(String(b || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function sanitizeProfilePhotoDataUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 450_000) return '';
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNumber(val: unknown, fallback: number, min = 0, max = 100): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function normalizePhotos(raw: unknown, prefix: string): MathsUnitPhoto[] {
  if (!Array.isArray(raw)) return [];
  const out: MathsUnitPhoto[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const id = asString(obj.id).trim() || `${prefix}-p-${idx + 1}`;
    const imageData = asString(obj.imageData);
    out.push({
      id,
      title: asString(obj.title) || `Page ${idx + 1}`,
      caption: asString(obj.caption),
      imageData,
    });
  });
  return out;
}

function normalizeCustomBlocks(raw: unknown): CustomSiteBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
    .map((b, idx) => {
      const placementRaw = asString(b.placement);
      const placement: 'login' | 'chooser' | 'both' =
        placementRaw === 'login' || placementRaw === 'chooser' || placementRaw === 'both'
          ? placementRaw
          : 'both';
      return {
        id: asString(b.id).trim() || `blk-${idx + 1}`,
        badge: asString(b.badge),
        title: asString(b.title),
        body: asString(b.body),
        linkLabel: asString(b.linkLabel),
        linkUrl: asString(b.linkUrl),
        placement,
      };
    });
}

export function normalizeSiteCustomization(raw: unknown): SiteCustomization {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cornerRaw = asString(obj.cardCornerRadius);
  const cardCornerRadius: SiteCustomization['cardCornerRadius'] =
    cornerRaw === 'rounded-xl' || cornerRaw === 'rounded-2xl' || cornerRaw === 'rounded-3xl'
      ? cornerRaw
      : DEFAULT_SITE_CUSTOMIZATION.cardCornerRadius;
  const fontRaw = asString(obj.fontFamily);
  const fontFamily: SiteCustomization['fontFamily'] =
    fontRaw === 'modern' || fontRaw === 'classic' || fontRaw === 'mono'
      ? fontRaw
      : DEFAULT_SITE_CUSTOMIZATION.fontFamily;

  return {
    portalName: asString(obj.portalName, DEFAULT_SITE_CUSTOMIZATION.portalName) || DEFAULT_SITE_CUSTOMIZATION.portalName,
    loginSubtitle: asString(obj.loginSubtitle, DEFAULT_SITE_CUSTOMIZATION.loginSubtitle),
    loginButtonText:
      asString(obj.loginButtonText, DEFAULT_SITE_CUSTOMIZATION.loginButtonText) ||
      DEFAULT_SITE_CUSTOMIZATION.loginButtonText,
    welcomePrefix: asString(obj.welcomePrefix, DEFAULT_SITE_CUSTOMIZATION.welcomePrefix),
    chooserBadgeText: asString(obj.chooserBadgeText, DEFAULT_SITE_CUSTOMIZATION.chooserBadgeText),
    loginLogoUrl:
      asString(obj.loginLogoUrl).trim() || DEFAULT_SITE_CUSTOMIZATION.loginLogoUrl,
    loginBgUrl: asString(obj.loginBgUrl).trim() || DEFAULT_SITE_CUSTOMIZATION.loginBgUrl,
    siteBgUrl: asString(obj.siteBgUrl).trim() || DEFAULT_SITE_CUSTOMIZATION.siteBgUrl,
    overlayOpacity: asNumber(obj.overlayOpacity, DEFAULT_SITE_CUSTOMIZATION.overlayOpacity, 0, 90),
    cardGlassOpacity: asNumber(obj.cardGlassOpacity, DEFAULT_SITE_CUSTOMIZATION.cardGlassOpacity, 10, 90),
    accentFrom: asString(obj.accentFrom).trim() || DEFAULT_SITE_CUSTOMIZATION.accentFrom,
    accentTo: asString(obj.accentTo).trim() || DEFAULT_SITE_CUSTOMIZATION.accentTo,
    cardCornerRadius,
    fontFamily,
    announcementBanner: asString(obj.announcementBanner),
    showAnnouncementOnLogin: Boolean(obj.showAnnouncementOnLogin),
    footerNote: asString(obj.footerNote, DEFAULT_SITE_CUSTOMIZATION.footerNote),
    outOfSyllabusTitle:
      asString(obj.outOfSyllabusTitle, DEFAULT_SITE_CUSTOMIZATION.outOfSyllabusTitle) ||
      DEFAULT_SITE_CUSTOMIZATION.outOfSyllabusTitle,
    englishTitle:
      asString(obj.englishTitle, DEFAULT_SITE_CUSTOMIZATION.englishTitle) ||
      DEFAULT_SITE_CUSTOMIZATION.englishTitle,
    englishSubtitle: asString(obj.englishSubtitle, DEFAULT_SITE_CUSTOMIZATION.englishSubtitle),
    mathsTitle:
      asString(obj.mathsTitle, DEFAULT_SITE_CUSTOMIZATION.mathsTitle) ||
      DEFAULT_SITE_CUSTOMIZATION.mathsTitle,
    mathsSubtitle: asString(obj.mathsSubtitle, DEFAULT_SITE_CUSTOMIZATION.mathsSubtitle),
    adabTitle:
      asString(obj.adabTitle, DEFAULT_SITE_CUSTOMIZATION.adabTitle) ||
      DEFAULT_SITE_CUSTOMIZATION.adabTitle,
    adabSubtitle: asString(obj.adabSubtitle, DEFAULT_SITE_CUSTOMIZATION.adabSubtitle),
    showProfileMenu:
      typeof obj.showProfileMenu === 'boolean'
        ? obj.showProfileMenu
        : DEFAULT_SITE_CUSTOMIZATION.showProfileMenu,
    customBlocks: normalizeCustomBlocks(obj.customBlocks),
    customCss: asString(obj.customCss),
    updatedAt: asString(obj.updatedAt),
  };
}

export function normalizePortalData(raw: unknown): PortalData {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  // Maths
  const rawMaths = Array.isArray(obj.maths) ? obj.maths : DEFAULT_DATA.maths;
  const maths: MathsUnit[] = rawMaths
    .filter((u): u is Record<string, unknown> => Boolean(u && typeof u === 'object'))
    .map((u, idx) => {
      const id = asString(u.id).trim() || `maths-unit-${idx + 1}`;
      const rawQuestions = Array.isArray(u.figureItOutQuestions) ? u.figureItOutQuestions : [];
      const figureItOutQuestions: FioQuestion[] = rawQuestions
        .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
        .map((q) => ({
          question: asString(q.question),
          answer: asString(q.answer),
        }))
        .filter((q) => q.question.trim() || q.answer.trim());

      return {
        id,
        unitLabel: asString(u.unitLabel) || `Unit ${idx + 1}`,
        title: asString(u.title) || `Unit ${idx + 1}`,
        category: asString(u.category) || 'Mathematics',
        tag: asString(u.tag) || asString(u.unitLabel) || `Unit ${idx + 1}`,
        summary: asString(u.summary),
        notes: asString(u.notes),
        pdfName: asString(u.pdfName),
        photos: normalizePhotos(u.photos, id),
        solutionPdfName: asString(u.solutionPdfName),
        solutionPhotos: normalizePhotos(u.solutionPhotos, `${id}-sol`),
        figureItOutQuestions,
        hidden: Boolean(u.hidden),
      };
    });

  if (maths.length === 0) {
    maths.push(...DEFAULT_DATA.maths.map((u) => ({ ...u })));
  }

  // English
  const rawEnglish = Array.isArray(obj.english) ? obj.english : DEFAULT_DATA.english;
  const english: EnglishChapter[] = rawEnglish
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c, idx) => {
      const id = asString(c.id).trim() || `eng-ch-${idx + 1}`;
      const wordMeanings = Array.isArray(c.wordMeanings)
        ? c.wordMeanings
            .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
            .map((w) => ({ word: asString(w.word), meaning: asString(w.meaning) }))
        : [];
      const phrases = Array.isArray(c.phrases)
        ? c.phrases
            .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
            .map((p) => ({ phrase: asString(p.phrase), meaning: asString(p.meaning) }))
        : [];
      return {
        id,
        chapterLabel: asString(c.chapterLabel) || `Chapter ${idx + 1}`,
        title: asString(c.title) || `Chapter ${idx + 1}`,
        tag: asString(c.tag) || asString(c.chapterLabel) || `Chapter ${idx + 1}`,
        summary: asString(c.summary),
        notes: asString(c.notes),
        pdfName: asString(c.pdfName),
        photos: normalizePhotos(c.photos, id),
        wordMeanings,
        phrases,
        hidden: Boolean(c.hidden),
      };
    });

  // Adab Chapters
  const rawAdabChapters = Array.isArray(obj.adabChapters)
    ? obj.adabChapters
    : DEFAULT_DATA.adabChapters;
  const adabChapters: AdabChapter[] = rawAdabChapters
    .filter((ch): ch is Record<string, unknown> => Boolean(ch && typeof ch === 'object'))
    .map((ch, idx) => {
      const id = asString(ch.id).trim() || `adab-ch-${idx + 1}`;
      const num =
        typeof ch.chapterNumber === 'number' && Number.isFinite(ch.chapterNumber)
          ? Math.max(1, Math.floor(ch.chapterNumber))
          : idx + 1;
      return {
        id,
        chapterNumber: num,
        chapterLabel: asString(ch.chapterLabel) || `Chapter ${num}`,
        title: asString(ch.title) || `Adab Chapter ${num}`,
        summary: asString(ch.summary),
        pdfName: asString(ch.pdfName),
        photos: normalizePhotos(ch.photos, id),
        hidden: Boolean(ch.hidden),
      };
    });

  // Custom Subjects (seed Science once if not already seeded)
  const scienceSeededFlag = Boolean(obj.scienceSeeded);
  const rawCustomSubjects = Array.isArray(obj.customSubjects) ? obj.customSubjects : [];
  let customSubjects: CustomSubject[] = rawCustomSubjects
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx) => {
      const id = asString(s.id).trim() || `subject-${idx + 1}`;
      const rawSections = Array.isArray(s.sections) ? s.sections : [];
      const sections: CustomSubjectSection[] = rawSections
        .filter((sec): sec is Record<string, unknown> => Boolean(sec && typeof sec === 'object'))
        .map((sec, sIdx) => {
          const secId = asString(sec.id).trim() || `${id}-sec-${sIdx + 1}`;
          return {
            id: secId,
            label: asString(sec.label) || `Chapter ${sIdx + 1}`,
            title: asString(sec.title) || `Chapter ${sIdx + 1}`,
            summary: asString(sec.summary),
            notes: asString(sec.notes),
            pdfName: asString(sec.pdfName),
            photos: normalizePhotos(sec.photos, secId),
            hidden: Boolean(sec.hidden),
          };
        });
      return {
        id,
        name: asString(s.name).trim() || `Subject ${idx + 1}`,
        sections,
      };
    });

  let scienceSeeded = scienceSeededFlag;
  if (!scienceSeeded) {
    const hasScience = customSubjects.some(
      (s) => s.name.trim().toLowerCase() === 'science' || s.id === DEFAULT_SCIENCE_SUBJECT.id
    );
    if (!hasScience) {
      customSubjects = [
        {
          ...DEFAULT_SCIENCE_SUBJECT,
          sections: DEFAULT_SCIENCE_SUBJECT.sections.map((sec) => ({
            ...sec,
            photos: [],
          })),
        },
        ...customSubjects,
      ];
    }
    scienceSeeded = true;
  }

  // Admission Numbers
  const rawAdmissions = Array.isArray(obj.admissionNumbers) ? obj.admissionNumbers : [];
  const admissionNumbers: AdmissionRecord[] = rawAdmissions
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
    .map((a) => ({
      admissionNo: asString(a.admissionNo).trim(),
      password: asString(a.password),
      studentName: asString(a.studentName),
      className: asString(a.className),
      phone: asString(a.phone),
      bio: asString(a.bio),
      profilePhoto: sanitizeProfilePhotoDataUrl(a.profilePhoto),
      profileUpdatedAt: asString(a.profileUpdatedAt),
      passwordUpdatedAt: asString(a.passwordUpdatedAt),
      allowMessage: Boolean(a.allowMessage),
      kusruthiMarks:
        typeof a.kusruthiMarks === 'number' && Number.isFinite(a.kusruthiMarks)
          ? Math.max(0, Math.floor(a.kusruthiMarks))
          : 0,
    }))
    .filter((a) => Boolean(a.admissionNo))
    .sort((a, b) => compareAdmissionNumbers(a.admissionNo, b.admissionNo));

  // Messages
  const rawMessages = Array.isArray(obj.messages) ? obj.messages : [];
  const messages: AdminMessage[] = rawMessages
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m, idx) => ({
      id: asString(m.id).trim() || `msg-${idx + 1}`,
      title: asString(m.title) || 'Notice',
      body: asString(m.body),
      time: asString(m.time),
      audience: asString(m.audience) === 'own' ? 'own' : 'all',
      targetAdmissionNo: asString(m.targetAdmissionNo),
    }));

  // Student Messages
  const rawStudentMessages = Array.isArray(obj.studentMessages) ? obj.studentMessages : [];
  const studentMessages: StudentMessage[] = rawStudentMessages
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m, idx) => ({
      id: asString(m.id).trim() || `smsg-${idx + 1}`,
      admissionNo: asString(m.admissionNo),
      studentName: asString(m.studentName),
      title: asString(m.title),
      body: asString(m.body),
      time: asString(m.time),
    }));

  // Kusruthi Questions
  const rawKusruthi = Array.isArray(obj.kusruthiQuestions) ? obj.kusruthiQuestions : [];
  const kusruthiQuestions: KusruthiQuestion[] = rawKusruthi
    .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
    .map((q, idx) => {
      const statusRaw = asString(q.status);
      const status: KusruthiQuestion['status'] =
        statusRaw === 'correct' || statusRaw === 'wrong' ? statusRaw : 'active';
      return {
        id: asString(q.id).trim() || `kq-${idx + 1}`,
        question: asString(q.question),
        expectedAnswer: asString(q.expectedAnswer),
        assignedToAdmissionNo: asString(q.assignedToAdmissionNo),
        status,
        submittedAnswer: asString(q.submittedAnswer),
        answeredAt: asString(q.answeredAt),
        createdAt: asString(q.createdAt),
      };
    });

  // Legacy Adab Photos
  const rawAdabPhotos = Array.isArray(obj.adabPhotos) ? obj.adabPhotos : [];
  const adabPhotos: AdabPhoto[] = rawAdabPhotos
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p, idx) => ({
      id: asString(p.id).trim() || `adab-photo-${idx + 1}`,
      title: asString(p.title),
      caption: asString(p.caption),
      imageData: asString(p.imageData),
      hidden: Boolean(p.hidden),
    }));

  // Hidden Subjects
  const rawHidden =
    obj.hiddenSubjects && typeof obj.hiddenSubjects === 'object'
      ? (obj.hiddenSubjects as Record<string, unknown>)
      : {};
  const rawHiddenCustom =
    rawHidden.custom && typeof rawHidden.custom === 'object'
      ? (rawHidden.custom as Record<string, unknown>)
      : {};
  const customHiddenMap: Record<string, boolean> = {};
  Object.entries(rawHiddenCustom).forEach(([k, v]) => {
    if (k) customHiddenMap[k] = Boolean(v);
  });

  const hiddenSubjects: HiddenSubjects = {
    outOfSyllabus: Boolean(rawHidden.outOfSyllabus),
    englishCourse: Boolean(rawHidden.englishCourse),
    kusruthiQuestions: Boolean(rawHidden.kusruthiQuestions),
    english: Boolean(rawHidden.english),
    maths: Boolean(rawHidden.maths),
    adab: Boolean(rawHidden.adab),
    custom: customHiddenMap,
  };

  // Admin Profile
  const rawAdminProf =
    obj.adminProfile && typeof obj.adminProfile === 'object'
      ? (obj.adminProfile as Record<string, unknown>)
      : {};
  const adminProfile: AdminProfile = {
    displayName: asString(rawAdminProf.displayName) || DEFAULT_ADMIN_PROFILE.displayName,
    roleTitle: asString(rawAdminProf.roleTitle) || DEFAULT_ADMIN_PROFILE.roleTitle,
    phone: asString(rawAdminProf.phone),
    bio: asString(rawAdminProf.bio),
    profilePhoto: sanitizeProfilePhotoDataUrl(rawAdminProf.profilePhoto),
    profileUpdatedAt: asString(rawAdminProf.profileUpdatedAt),
    passwordUpdatedAt: asString(rawAdminProf.passwordUpdatedAt),
  };

  return {
    maths,
    english,
    adabChapters,
    customSubjects,
    admissionNumbers,
    messages,
    studentMessages,
    kusruthiQuestions,
    adabPhotos,
    hiddenSubjects,
    adminKey: asString(obj.adminKey),
    adminProfile,
    siteCustomization: normalizeSiteCustomization(obj.siteCustomization),
    scienceSeeded,
  };
}
