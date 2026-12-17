import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  Compass,
  Database,
  Eye,
  EyeOff,
  FlaskConical,
  FolderPlus,
  HelpCircle,
  IdCard,
  Images,
  Key,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Palette,
  Pen,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  SlidersVertical,
  SquareRadical,
  Trash2,
  TriangleAlert,
  User,
  UserPen,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_KEY,
  DEFAULT_DATA,
  DEFAULT_SCIENCE_SUBJECT,
  DEFAULT_SITE_CUSTOMIZATION,
  compareAdmissionNumbers,
  normalizePortalData,
} from '../data/portalStorage';
import { readAndResizeImageFile } from '../utils/imageUpload';
import { isPdfFile, renderPdfFileToPhotos } from '../utils/pdfImport';
import { DatabaseVaultPanel } from './DatabaseVaultPanel';
import { WebsiteStudioPanel } from './WebsiteStudioPanel';
import {
  AdminTab,
  ChapterPhrase,
  CustomSubject,
  FioQuestion,
  MathsUnitPhoto,
  PortalData,
  WordMeaning,
} from '../types/portal';

interface AdminDashboardProps {
  authToken: string | null;
  portalData: PortalData;
  saveStatus: { text: string; isError: boolean };
  activeTab: AdminTab;
  onChangeTab: (tab: AdminTab) => void;
  onPersist: (nextData: PortalData, toastMsg?: string) => void;
  onRevealPasswords: (
    adminPassword: string
  ) => Promise<
    | { ok: true; adminKey: string; passwordsByAdmission: Record<string, string> }
    | { ok: false; error: string }
  >;
  onRefreshPortalData?: () => Promise<void> | void;
  onLoadChapterMedia?: (target: {
    ownerType: 'maths' | 'maths-solution' | 'english' | 'adab' | 'custom';
    ownerId: string;
    subjectId?: string;
    sectionId?: string;
  }) => Promise<MathsUnitPhoto[]>;
  onOpenMyProfile?: (tab: 'profile' | 'password') => void;
  onOpenSubject: (subject: string) => void;
  onLock: () => void;
}

export function AdminDashboard({
  authToken,
  portalData,
  saveStatus,
  activeTab,
  onChangeTab,
  onPersist,
  onRevealPasswords,
  onRefreshPortalData,
  onLoadChapterMedia,
  onOpenMyProfile,
  onOpenSubject,
  onLock,
}: AdminDashboardProps) {
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const mediaFetchTicketRef = useRef(0);
  const solutionMediaFetchTicketRef = useRef(0);
  const slotPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const slotTargetRef = useRef<{
    scope: 'maths-english' | 'maths-solution' | 'adab' | 'custom';
    index: number;
    mode: 'replace' | 'insert-after';
  } | null>(null);

  // Maths & English editor state
  const [selectedUnitId, setSelectedUnitId] = useState<string>(portalData.maths[0]?.id || 'unit-1');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(portalData.english[0]?.id || 'ch-1');
  const [cardLabel, setCardLabel] = useState('');
  const [cardTitle, setCardTitle] = useState('');
  const [cardCategory, setCardCategory] = useState('');
  const [cardTag, setCardTag] = useState('');
  const [cardSummary, setCardSummary] = useState('');
  const [cardNotes, setCardNotes] = useState('');
  const [unitPdfName, setUnitPdfName] = useState('');
  const [unitPhotos, setUnitPhotos] = useState<MathsUnitPhoto[]>([]);
  const latestUnitPhotosRef = useRef<MathsUnitPhoto[]>([]);
  latestUnitPhotosRef.current = unitPhotos;
  const [unitPhotoError, setUnitPhotoError] = useState('');
  const [isProcessingUnitPhotos, setIsProcessingUnitPhotos] = useState(false);
  const [pdfUploadProgress, setPdfUploadProgress] = useState('');
  const mathsFileInputRef = useRef<HTMLInputElement | null>(null);
  const [unitSolutionPdfName, setUnitSolutionPdfName] = useState('');
  const [unitSolutionPhotos, setUnitSolutionPhotos] = useState<MathsUnitPhoto[]>([]);
  const latestUnitSolutionPhotosRef = useRef<MathsUnitPhoto[]>([]);
  latestUnitSolutionPhotosRef.current = unitSolutionPhotos;
  const [unitSolutionPhotoError, setUnitSolutionPhotoError] = useState('');
  const [isProcessingSolutionPhotos, setIsProcessingSolutionPhotos] = useState(false);
  const [solutionPdfProgress, setSolutionPdfProgress] = useState('');
  const mathsSolutionFileInputRef = useRef<HTMLInputElement | null>(null);
  const [fioRows, setFioRows] = useState<FioQuestion[]>([{ question: '', answer: '' }]);
  const [wordRows, setWordRows] = useState<WordMeaning[]>([{ word: '', meaning: '' }]);
  const [phraseRows, setPhraseRows] = useState<ChapterPhrase[]>([{ phrase: '', meaning: '' }]);
  const [formError, setFormError] = useState('');

  // Adab chapters state
  const [selectedAdabChapterId, setSelectedAdabChapterId] = useState<string>(
    portalData.adabChapters[0]?.id || ''
  );
  const [adabChapterNumber, setAdabChapterNumber] = useState<string>(
    String(portalData.adabChapters[0]?.chapterNumber || 1)
  );
  const [adabChapterLabel, setAdabChapterLabel] = useState<string>(
    portalData.adabChapters[0]?.chapterLabel || 'Chapter 1'
  );
  const [adabChapterTitle, setAdabChapterTitle] = useState<string>(
    portalData.adabChapters[0]?.title || 'Chapter 1'
  );
  const [adabChapterSummary, setAdabChapterSummary] = useState<string>(
    portalData.adabChapters[0]?.summary || ''
  );
  const [adabPdfName, setAdabPdfName] = useState<string>(
    portalData.adabChapters[0]?.pdfName || ''
  );
  const [adabChapterPhotos, setAdabChapterPhotos] = useState<MathsUnitPhoto[]>(
    portalData.adabChapters[0]?.photos || []
  );
  const latestAdabPhotosRef = useRef<MathsUnitPhoto[]>([]);
  latestAdabPhotosRef.current = adabChapterPhotos;
  const [adabFormError, setAdabFormError] = useState('');
  const [isProcessingAdabPhotos, setIsProcessingAdabPhotos] = useState(false);
  const [adabPdfProgress, setAdabPdfProgress] = useState('');
  const adabFileInputRef = useRef<HTMLInputElement | null>(null);

  // Custom subject state
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectChapterCount, setNewSubjectChapterCount] = useState('4');
  const [subjectFormError, setSubjectFormError] = useState('');
  const [selectedCustomSubjectId, setSelectedCustomSubjectId] = useState<string | null>(
    portalData.customSubjects[0]?.id || null
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    portalData.customSubjects[0]?.sections[0]?.id || ''
  );
  const [customItemLabel, setCustomItemLabel] = useState('');
  const [customItemTitle, setCustomItemTitle] = useState('');
  const [customItemSummary, setCustomItemSummary] = useState('');
  const [customItemNotes, setCustomItemNotes] = useState('');
  const [customItemPdfName, setCustomItemPdfName] = useState('');
  const [customItemPhotos, setCustomItemPhotos] = useState<MathsUnitPhoto[]>([]);
  const latestCustomPhotosRef = useRef<MathsUnitPhoto[]>([]);
  latestCustomPhotosRef.current = customItemPhotos;
  const [customPhotoError, setCustomPhotoError] = useState('');
  const [isProcessingCustomPhotos, setIsProcessingCustomPhotos] = useState(false);
  const [customPdfProgress, setCustomPdfProgress] = useState('');
  const customFileInputRef = useRef<HTMLInputElement | null>(null);

  // Admission No state
  const [admissionNoInput, setAdmissionNoInput] = useState('');
  const [admissionPasswordInput, setAdmissionPasswordInput] = useState('');
  const [showAdmissionPassInput, setShowAdmissionPassInput] = useState(false);
  const [studentNameInput, setStudentNameInput] = useState('');
  const [studentClassInput, setStudentClassInput] = useState('');
  const [studentPhoneInput, setStudentPhoneInput] = useState('');
  const [admissionFormError, setAdmissionFormError] = useState('');
  const [editingAdNo, setEditingAdNo] = useState<string | null>(null);
  const [editingAdPass, setEditingAdPass] = useState('');
  const [editingProfileAdNo, setEditingProfileAdNo] = useState<string | null>(null);
  const [editingProfileName, setEditingProfileName] = useState('');
  const [editingProfileClass, setEditingProfileClass] = useState('');
  const [editingProfilePhone, setEditingProfilePhone] = useState('');
  const [editingProfileBio, setEditingProfileBio] = useState('');
  const [isSyncingLatest, setIsSyncingLatest] = useState(false);

  // Message state & Side Message Center
  const [showSideMessageCenter, setShowSideMessageCenter] = useState(false);
  const [messageAudience, setMessageAudience] = useState<'all' | 'own'>('all');
  const [messageTargetAdNo, setMessageTargetAdNo] = useState(
    portalData.admissionNumbers[0]?.admissionNo || ''
  );
  const [messageTitleInput, setMessageTitleInput] = useState('');
  const [messageBodyInput, setMessageBodyInput] = useState('');
  const [messageFormError, setMessageFormError] = useState('');

  // Password state
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [passwordFormError, setPasswordFormError] = useState('');

  const handleSyncLatestAccounts = async () => {
    if (isSyncingLatest) return;
    setIsSyncingLatest(true);
    try {
      if (onRefreshPortalData) {
        await onRefreshPortalData();
      }
      showToast('Synced latest profiles from database.');
    } finally {
      setIsSyncingLatest(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2600);
  };

  const commitData = (nextData: PortalData, msg?: string) => {
    onPersist(nextData, msg);
    if (msg) showToast(msg);
  };

  const loadUnitIntoForm = (unitId: string) => {
    const unit = portalData.maths.find((u) => u.id === unitId) || portalData.maths[0];
    if (!unit) return;
    setSelectedUnitId(unit.id);
    setCardLabel(unit.unitLabel || unit.tag || '');
    setCardTitle(unit.title || '');
    setCardCategory(unit.category || '');
    setCardTag(unit.tag || unit.unitLabel || '');
    setCardSummary(unit.summary || '');
    setCardNotes(unit.notes || '');
    setUnitPdfName(unit.pdfName || '');
    const initialPhotos = (unit.photos || []).map((p) => ({ ...p }));
    setUnitPhotos(initialPhotos);
    setUnitPhotoError('');
    if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
    setUnitSolutionPdfName(unit.solutionPdfName || '');
    const initialSolutionPhotos = (unit.solutionPhotos || []).map((p) => ({ ...p }));
    setUnitSolutionPhotos(initialSolutionPhotos);
    setUnitSolutionPhotoError('');
    if (mathsSolutionFileInputRef.current) mathsSolutionFileInputRef.current.value = '';
    setFioRows(
      unit.figureItOutQuestions.length > 0
        ? unit.figureItOutQuestions.map((q) => ({ ...q }))
        : [{ question: '', answer: '' }]
    );
    setFormError('');

    if (onLoadChapterMedia && initialPhotos.some((p) => !p.imageData)) {
      const ticket = ++mediaFetchTicketRef.current;
      void onLoadChapterMedia({ ownerType: 'maths', ownerId: unit.id }).then((hydrated) => {
        if (mediaFetchTicketRef.current === ticket && hydrated.length > 0) {
          setUnitPhotos(hydrated.map((p) => ({ ...p })));
        }
      });
    }

    if (onLoadChapterMedia && initialSolutionPhotos.some((p) => !p.imageData)) {
      const solTicket = ++solutionMediaFetchTicketRef.current;
      void onLoadChapterMedia({ ownerType: 'maths-solution', ownerId: unit.id }).then(
        (hydrated) => {
          if (solutionMediaFetchTicketRef.current === solTicket && hydrated.length > 0) {
            setUnitSolutionPhotos(hydrated.map((p) => ({ ...p })));
          }
        }
      );
    }
  };

  const persistPhotoListImmediately = (
    scope: 'maths' | 'maths-solution' | 'english' | 'adab' | 'custom',
    nextPhotos: MathsUnitPhoto[],
    nextPdfNameOverride?: string,
    toastText?: string
  ) => {
    const normalizedPhotos = nextPhotos.map((p, pageIdx) => ({
      ...p,
      title: `Page ${pageIdx + 1}`,
      caption: '',
    }));

    if (scope === 'maths') {
      const idx = portalData.maths.findIndex((u) => u.id === selectedUnitId);
      if (idx === -1) return;
      const nextMaths = [...portalData.maths];
      nextMaths[idx] = {
        ...nextMaths[idx],
        pdfName: nextPdfNameOverride !== undefined ? nextPdfNameOverride : unitPdfName.trim(),
        photos: normalizedPhotos,
      };
      commitData({ ...portalData, maths: nextMaths }, toastText);
    } else if (scope === 'maths-solution') {
      const idx = portalData.maths.findIndex((u) => u.id === selectedUnitId);
      if (idx === -1) return;
      const nextMaths = [...portalData.maths];
      nextMaths[idx] = {
        ...nextMaths[idx],
        solutionPdfName:
          nextPdfNameOverride !== undefined ? nextPdfNameOverride : unitSolutionPdfName.trim(),
        solutionPhotos: normalizedPhotos,
      };
      commitData({ ...portalData, maths: nextMaths }, toastText);
    } else if (scope === 'english') {
      const idx = portalData.english.findIndex((c) => c.id === selectedChapterId);
      if (idx === -1) return;
      const nextEnglish = [...portalData.english];
      nextEnglish[idx] = {
        ...nextEnglish[idx],
        pdfName: nextPdfNameOverride !== undefined ? nextPdfNameOverride : unitPdfName.trim(),
        photos: normalizedPhotos,
      };
      commitData({ ...portalData, english: nextEnglish }, toastText);
    } else if (scope === 'adab') {
      const idx = portalData.adabChapters.findIndex((c) => c.id === selectedAdabChapterId);
      if (idx === -1) return;
      const nextChapters = [...portalData.adabChapters];
      nextChapters[idx] = {
        ...nextChapters[idx],
        pdfName: nextPdfNameOverride !== undefined ? nextPdfNameOverride : adabPdfName.trim(),
        photos: normalizedPhotos,
      };
      commitData({ ...portalData, adabChapters: nextChapters }, toastText);
    } else if (scope === 'custom') {
      const subjIdx = portalData.customSubjects.findIndex((s) => s.id === selectedCustomSubjectId);
      if (subjIdx === -1) return;
      const subj = portalData.customSubjects[subjIdx];
      const secIdx = subj.sections.findIndex((sec) => sec.id === selectedSectionId);
      if (secIdx === -1) return;
      const nextSections = [...subj.sections];
      nextSections[secIdx] = {
        ...nextSections[secIdx],
        pdfName: nextPdfNameOverride !== undefined ? nextPdfNameOverride : customItemPdfName.trim(),
        photos: normalizedPhotos,
      };
      const nextSubjects = [...portalData.customSubjects];
      nextSubjects[subjIdx] = { ...subj, sections: nextSections };
      commitData({ ...portalData, customSubjects: nextSubjects }, toastText);
    }
  };

  const loadChapterIntoForm = (chapterId: string) => {
    const ch = portalData.english.find((c) => c.id === chapterId) || portalData.english[0];
    if (!ch) {
      setSelectedChapterId('');
      setCardLabel('');
      setCardTitle('');
      setCardTag('');
      setCardSummary('');
      setCardNotes('');
      setUnitPdfName('');
      setUnitPhotos([]);
      setUnitPhotoError('');
      if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
      setWordRows([{ word: '', meaning: '' }]);
      setPhraseRows([{ phrase: '', meaning: '' }]);
      setFormError('');
      return;
    }
    setSelectedChapterId(ch.id);
    setCardLabel(ch.chapterLabel || ch.tag || '');
    setCardTitle(ch.title || '');
    setCardTag(ch.tag || ch.chapterLabel || '');
    setCardSummary(ch.summary || '');
    setCardNotes(ch.notes || '');
    setUnitPdfName(ch.pdfName || '');
    const initialPhotos = (ch.photos || []).map((p) => ({ ...p }));
    setUnitPhotos(initialPhotos);
    setUnitPhotoError('');
    if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
    setWordRows(
      ch.wordMeanings.length > 0
        ? ch.wordMeanings.map((w) => ({ ...w }))
        : [{ word: '', meaning: '' }]
    );
    setPhraseRows(
      ch.phrases && ch.phrases.length > 0
        ? ch.phrases.map((p) => ({ ...p }))
        : [{ phrase: '', meaning: '' }]
    );
    setFormError('');

    if (onLoadChapterMedia && initialPhotos.some((p) => !p.imageData)) {
      const ticket = ++mediaFetchTicketRef.current;
      void onLoadChapterMedia({ ownerType: 'english', ownerId: ch.id }).then((hydrated) => {
        if (mediaFetchTicketRef.current === ticket && hydrated.length > 0) {
          setUnitPhotos(hydrated.map((p) => ({ ...p })));
        }
      });
    }
  };

  const loadSectionIntoForm = (subj: CustomSubject, sectionId: string) => {
    const sec = subj.sections.find((s) => s.id === sectionId) || subj.sections[0];
    if (!sec) return;
    setSelectedSectionId(sec.id);
    setCustomItemLabel(sec.label || '');
    setCustomItemTitle(sec.title || '');
    setCustomItemSummary(sec.summary || '');
    setCustomItemNotes(sec.notes || '');
    setCustomItemPdfName(sec.pdfName || '');
    const initialPhotos = (sec.photos || []).map((p) => ({ ...p }));
    setCustomItemPhotos(initialPhotos);
    setCustomPhotoError('');
    if (customFileInputRef.current) customFileInputRef.current.value = '';

    if (onLoadChapterMedia && initialPhotos.some((p) => !p.imageData)) {
      const ticket = ++mediaFetchTicketRef.current;
      void onLoadChapterMedia({
        ownerType: 'custom',
        ownerId: sec.id,
        subjectId: subj.id,
        sectionId: sec.id,
      }).then((hydrated) => {
        if (mediaFetchTicketRef.current === ticket && hydrated.length > 0) {
          setCustomItemPhotos(hydrated.map((p) => ({ ...p })));
        }
      });
    }
  };

  const syncCustomSubjectEditor = (preferredSubjectId: string | null = null) => {
    const subjects = portalData.customSubjects;
    if (subjects.length === 0) {
      setSelectedCustomSubjectId(null);
      setSelectedSectionId('');
      return;
    }
    const target =
      subjects.find((s) => s.id === (preferredSubjectId || selectedCustomSubjectId)) || subjects[0];
    setSelectedCustomSubjectId(target.id);
    const firstSec = target.sections[0];
    if (firstSec) {
      loadSectionIntoForm(target, firstSec.id);
    }
  };

  useEffect(() => {
    if (activeTab === 'maths') {
      loadUnitIntoForm(selectedUnitId);
    } else if (activeTab === 'english') {
      loadChapterIntoForm(selectedChapterId);
    } else if (activeTab === 'adab') {
      loadAdabChapterIntoForm(selectedAdabChapterId);
    } else if (activeTab === 'subjects') {
      syncCustomSubjectEditor(selectedCustomSubjectId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const isSubjectHidden = (subjectKey: string) => {
    const h = portalData.hiddenSubjects;
    if (subjectKey === 'out-of-syllabus') return Boolean(h.outOfSyllabus);
    if (subjectKey === 'english-course') return Boolean(h.englishCourse);
    if (subjectKey === 'kusruthi-questions') return Boolean(h.kusruthiQuestions);
    if (subjectKey === 'english') return Boolean(h.english);
    if (subjectKey === 'maths') return Boolean(h.maths);
    if (subjectKey === 'adab') return Boolean(h.adab);
    return Boolean(h.custom && h.custom[subjectKey]);
  };

  const setSubjectHiddenState = (subjectKey: string, hiddenBool: boolean) => {
    const nextHidden = {
      ...portalData.hiddenSubjects,
      custom: { ...portalData.hiddenSubjects.custom },
    };
    if (subjectKey === 'out-of-syllabus') nextHidden.outOfSyllabus = hiddenBool;
    else if (subjectKey === 'english-course') nextHidden.englishCourse = hiddenBool;
    else if (subjectKey === 'kusruthi-questions') nextHidden.kusruthiQuestions = hiddenBool;
    else if (subjectKey === 'english') nextHidden.english = hiddenBool;
    else if (subjectKey === 'maths') nextHidden.maths = hiddenBool;
    else if (subjectKey === 'adab') nextHidden.adab = hiddenBool;
    else nextHidden.custom[subjectKey] = hiddenBool;

    commitData({ ...portalData, hiddenSubjects: nextHidden }, `${hiddenBool ? 'Hidden' : 'Shown'} item.`);
  };

  const setMathsUnitHiddenState = (unitId: string, hiddenBool: boolean) => {
    const nextMaths = portalData.maths.map((u) =>
      u.id === unitId ? { ...u, hidden: hiddenBool } : u
    );
    commitData({ ...portalData, maths: nextMaths }, `${hiddenBool ? 'Hidden' : 'Shown'} Maths unit.`);
  };

  const setEnglishChapterHiddenState = (chapterId: string, hiddenBool: boolean) => {
    const nextEnglish = portalData.english.map((c) =>
      c.id === chapterId ? { ...c, hidden: hiddenBool } : c
    );
    commitData(
      { ...portalData, english: nextEnglish },
      `${hiddenBool ? 'Hidden' : 'Shown'} English chapter.`
    );
  };

  const setAdabChapterHiddenState = (chapterId: string, hiddenBool: boolean) => {
    const nextChapters = portalData.adabChapters.map((ch) =>
      ch.id === chapterId ? { ...ch, hidden: hiddenBool } : ch
    );
    commitData(
      { ...portalData, adabChapters: nextChapters },
      `${hiddenBool ? 'Hidden' : 'Shown'} Adab chapter.`
    );
  };

  const setCustomSectionHiddenState = (subjectId: string, sectionId: string, hiddenBool: boolean) => {
    const nextSubjects = portalData.customSubjects.map((s) =>
      s.id === subjectId
        ? {
            ...s,
            sections: s.sections.map((sec) =>
              sec.id === sectionId ? { ...sec, hidden: hiddenBool } : sec
            ),
          }
        : s
    );
    commitData(
      { ...portalData, customSubjects: nextSubjects },
      `${hiddenBool ? 'Hidden' : 'Shown'} section.`
    );
  };

  const handleHeaderOpenSubject = (
    subject: 'out-of-syllabus' | 'maths' | 'english' | 'adab'
  ) => {
    if (isSubjectHidden(subject)) {
      showToast('This subject is hidden. Click Show first to open it.');
      return;
    }
    onOpenSubject(subject);
  };

  const handleSaveContentForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const title = cardTitle.trim();

    if (activeTab === 'maths') {
      const idx = portalData.maths.findIndex((u) => u.id === selectedUnitId);
      if (idx === -1) return;
      const cleanedQuestions = fioRows
        .map((q) => ({ question: q.question.trim(), answer: q.answer.trim() }))
        .filter((q) => q.question || q.answer);

      const oldUnitLabel = nextSafeLabel(portalData.maths[idx].unitLabel, `Unit ${idx + 1}`);
      const nextUnitLabel = cardLabel.trim() || oldUnitLabel;
      const effectiveTitle = title || nextUnitLabel;
      const syncedTag =
        cardTag.trim() === oldUnitLabel && nextUnitLabel !== oldUnitLabel
          ? nextUnitLabel
          : cardTag.trim() || nextUnitLabel;

      const nextMaths = [...portalData.maths];
      nextMaths[idx] = {
        ...nextMaths[idx],
        unitLabel: nextUnitLabel,
        title: effectiveTitle,
        category: cardCategory.trim() || nextMaths[idx].category || 'Maths',
        tag: syncedTag,
        summary: cardSummary.trim(),
        notes: cardNotes.trim(),
        pdfName: unitPdfName.trim(),
        photos: unitPhotos.map((p, photoIdx) => ({
          ...p,
          title: (p.title || '').trim() || `Page ${photoIdx + 1}`,
          caption: '',
        })),
        solutionPdfName: unitSolutionPdfName.trim(),
        solutionPhotos: unitSolutionPhotos.map((p, photoIdx) => ({
          ...p,
          title: (p.title || '').trim() || `Page ${photoIdx + 1}`,
          caption: '',
        })),
        figureItOutQuestions: cleanedQuestions,
      };
      setCardLabel(nextUnitLabel);
      setCardTitle(effectiveTitle);
      setCardTag(syncedTag);
      commitData({ ...portalData, maths: nextMaths }, `Saved ${nextUnitLabel} changes.`);
    } else if (activeTab === 'english') {
      const idx = portalData.english.findIndex((c) => c.id === selectedChapterId);
      if (idx === -1) return;
      const cleanedWords = wordRows
        .map((w) => ({ word: w.word.trim(), meaning: w.meaning.trim() }))
        .filter((w) => w.word || w.meaning);
      const cleanedPhrases = phraseRows
        .map((p) => ({ phrase: p.phrase.trim(), meaning: p.meaning.trim() }))
        .filter((p) => p.phrase || p.meaning);

      const oldChapterLabel = nextSafeLabel(
        portalData.english[idx].chapterLabel,
        `Chapter ${idx + 1}`
      );
      const nextChapterLabel = cardLabel.trim() || oldChapterLabel;
      const effectiveTitle = title || nextChapterLabel;
      const syncedTag =
        cardTag.trim() === oldChapterLabel && nextChapterLabel !== oldChapterLabel
          ? nextChapterLabel
          : cardTag.trim() || nextChapterLabel;

      const nextEnglish = [...portalData.english];
      nextEnglish[idx] = {
        ...nextEnglish[idx],
        chapterLabel: nextChapterLabel,
        title: effectiveTitle,
        tag: syncedTag,
        summary: cardSummary.trim(),
        notes: cardNotes.trim(),
        pdfName: unitPdfName.trim(),
        photos: unitPhotos.map((p, photoIdx) => ({
          ...p,
          title: (p.title || '').trim() || `Page ${photoIdx + 1}`,
          caption: '',
        })),
        wordMeanings: cleanedWords,
        phrases: cleanedPhrases,
      };
      setCardLabel(nextChapterLabel);
      setCardTitle(effectiveTitle);
      setCardTag(syncedTag);
      commitData({ ...portalData, english: nextEnglish }, `Saved ${nextChapterLabel} changes.`);
    }
  };

  function nextSafeLabel(val: string | undefined, fallback: string) {
    return val && val.trim() ? val.trim() : fallback;
  }

  const handleAddExtraMathsUnit = () => {
    const unitCount = portalData.maths.filter(
      (u) => u.id !== 'maths-intro' && u.unitLabel.trim().toLowerCase() !== 'introduction'
    ).length;
    const nextNum = unitCount + 1;
    const newId = `unit-${nextNum}-${Date.now()}`;
    const label = `Unit ${nextNum}`;
    const newUnit = {
      id: newId,
      unitLabel: label,
      title: label,
      category: 'Maths',
      tag: label,
      summary: '',
      notes: '',
      pdfName: '',
      photos: [],
      solutionPdfName: '',
      solutionPhotos: [],
      figureItOutQuestions: [],
    };
    const nextData = { ...portalData, maths: [...portalData.maths, newUnit] };
    commitData(nextData, `Added ${label}.`);
    setSelectedUnitId(newId);
    setCardLabel(newUnit.unitLabel);
    setCardTitle(newUnit.title);
    setCardCategory(newUnit.category);
    setCardTag(newUnit.tag);
    setCardSummary('');
    setCardNotes('');
    setUnitPdfName('');
    setUnitPhotos([]);
    setUnitPhotoError('');
    if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
    setUnitSolutionPdfName('');
    setUnitSolutionPhotos([]);
    setUnitSolutionPhotoError('');
    if (mathsSolutionFileInputRef.current) mathsSolutionFileInputRef.current.value = '';
    setFioRows([{ question: '', answer: '' }]);
  };

  const handleDeleteMathsUnit = (unitId: string) => {
    if (unitId === 'maths-intro') {
      showToast('Introduction box cannot be removed.');
      return;
    }
    if (portalData.maths.length <= 1) {
      showToast('At least one Maths unit is required.');
      return;
    }
    const remaining = portalData.maths.filter((u) => u.id !== unitId);
    commitData({ ...portalData, maths: remaining }, 'Removed Maths unit.');
    if (selectedUnitId === unitId && remaining[0]) {
      const nextFirst = remaining[0];
      setSelectedUnitId(nextFirst.id);
      setCardLabel(nextFirst.unitLabel || nextFirst.tag || '');
      setCardTitle(nextFirst.title || '');
      setCardCategory(nextFirst.category || '');
      setCardTag(nextFirst.tag || nextFirst.unitLabel || '');
      setCardSummary(nextFirst.summary || '');
      setCardNotes(nextFirst.notes || '');
      setUnitPdfName(nextFirst.pdfName || '');
      const initialPhotos = (nextFirst.photos || []).map((p) => ({ ...p }));
      setUnitPhotos(initialPhotos);
      setUnitPhotoError('');
      if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
      setUnitSolutionPdfName(nextFirst.solutionPdfName || '');
      const initialSolutionPhotos = (nextFirst.solutionPhotos || []).map((p) => ({ ...p }));
      setUnitSolutionPhotos(initialSolutionPhotos);
      setUnitSolutionPhotoError('');
      if (mathsSolutionFileInputRef.current) mathsSolutionFileInputRef.current.value = '';
      setFioRows(
        nextFirst.figureItOutQuestions.length > 0
          ? nextFirst.figureItOutQuestions.map((q) => ({ ...q }))
          : [{ question: '', answer: '' }]
      );
      setFormError('');
      if (onLoadChapterMedia && initialPhotos.some((p) => !p.imageData)) {
        const ticket = ++mediaFetchTicketRef.current;
        void onLoadChapterMedia({ ownerType: 'maths', ownerId: nextFirst.id }).then((hydrated) => {
          if (mediaFetchTicketRef.current === ticket && hydrated.length > 0) {
            setUnitPhotos(hydrated.map((p) => ({ ...p })));
          }
        });
      }
      if (onLoadChapterMedia && initialSolutionPhotos.some((p) => !p.imageData)) {
        const solTicket = ++solutionMediaFetchTicketRef.current;
        void onLoadChapterMedia({ ownerType: 'maths-solution', ownerId: nextFirst.id }).then(
          (hydrated) => {
            if (solutionMediaFetchTicketRef.current === solTicket && hydrated.length > 0) {
              setUnitSolutionPhotos(hydrated.map((p) => ({ ...p })));
            }
          }
        );
      }
    }
  };

  const handleMathsPhotoFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUnitPhotoError('');
    setPdfUploadProgress('');
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validFiles = files
      .filter((file) => isPdfFile(file) || file.type.startsWith('image/'))
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      );
    if (validFiles.length === 0) {
      setUnitPhotoError('Please select a PDF file or valid image files (JPG, PNG, WebP).');
      if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
      return;
    }

    if (validFiles.length < files.length) {
      setUnitPhotoError('Some unsupported files were skipped.');
    }

    setIsProcessingUnitPhotos(true);
    try {
      const uploaded: MathsUnitPhoto[] = [];
      let nextPageNo = latestUnitPhotosRef.current.length + 1;
      let detectedPdfName = '';
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        if (isPdfFile(file)) {
          if (!detectedPdfName) {
            detectedPdfName = file.name.replace(/\.pdf$/i, '').trim();
          }
          const pdfPages = await renderPdfFileToPhotos(
            file,
            activeTab === 'english' ? 'epdf' : 'mpdf',
            nextPageNo,
            (pageNum, totalPages) => {
              setPdfUploadProgress(`Converting PDF page ${pageNum} of ${totalPages}...`);
            }
          );
          uploaded.push(...pdfPages);
          nextPageNo += pdfPages.length;
        } else {
          const imageData = await readAndResizeImageFile(file);
          uploaded.push({
            id: `mphoto-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: `Page ${nextPageNo}`,
            caption: '',
            imageData,
          });
          nextPageNo += 1;
        }
      }
      const nextPdfName =
        detectedPdfName && !unitPdfName.trim() ? detectedPdfName : unitPdfName.trim();
      if (detectedPdfName && !unitPdfName.trim()) {
        setUnitPdfName(detectedPdfName);
      }
      const nextPhotos = [...latestUnitPhotosRef.current, ...uploaded];
      latestUnitPhotosRef.current = nextPhotos;
      setUnitPhotos(nextPhotos);
      persistPhotoListImmediately(
        activeTab === 'english' ? 'english' : 'maths',
        nextPhotos,
        nextPdfName,
        `Added ${uploaded.length} ${uploaded.length === 1 ? 'page' : 'pages'} & saved.`
      );
    } catch {
      setUnitPhotoError('Could not read the selected PDF or image file. Please try again.');
    } finally {
      setIsProcessingUnitPhotos(false);
      setPdfUploadProgress('');
      if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
    }
  };

  const handleMoveMathsPhoto = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= unitPhotos.length) return;
    const nextPhotos = [...unitPhotos];
    const [moved] = nextPhotos.splice(index, 1);
    nextPhotos.splice(targetIdx, 0, moved);
    latestUnitPhotosRef.current = nextPhotos;
    setUnitPhotos(nextPhotos);
    persistPhotoListImmediately(
      activeTab === 'english' ? 'english' : 'maths',
      nextPhotos,
      undefined,
      'Updated page order.'
    );
  };

  const handleMathsSolutionPhotoFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUnitSolutionPhotoError('');
    setSolutionPdfProgress('');
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validFiles = files
      .filter((file) => isPdfFile(file) || file.type.startsWith('image/'))
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      );
    if (validFiles.length === 0) {
      setUnitSolutionPhotoError('Please select a PDF file or valid image files (JPG, PNG, WebP).');
      if (mathsSolutionFileInputRef.current) mathsSolutionFileInputRef.current.value = '';
      return;
    }

    if (validFiles.length < files.length) {
      setUnitSolutionPhotoError('Some unsupported files were skipped.');
    }

    setIsProcessingSolutionPhotos(true);
    try {
      const uploaded: MathsUnitPhoto[] = [];
      let nextPageNo = latestUnitSolutionPhotosRef.current.length + 1;
      let detectedPdfName = '';
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        if (isPdfFile(file)) {
          if (!detectedPdfName) {
            detectedPdfName = file.name.replace(/\.pdf$/i, '').trim();
          }
          const pdfPages = await renderPdfFileToPhotos(
            file,
            'msol',
            nextPageNo,
            (pageNum, totalPages) => {
              setSolutionPdfProgress(`Converting Solution PDF page ${pageNum} of ${totalPages}...`);
            }
          );
          uploaded.push(...pdfPages);
          nextPageNo += pdfPages.length;
        } else {
          const imageData = await readAndResizeImageFile(file);
          uploaded.push({
            id: `msol-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: `Page ${nextPageNo}`,
            caption: '',
            imageData,
          });
          nextPageNo += 1;
        }
      }
      const nextPdfName =
        detectedPdfName && !unitSolutionPdfName.trim()
          ? detectedPdfName
          : unitSolutionPdfName.trim();
      if (detectedPdfName && !unitSolutionPdfName.trim()) {
        setUnitSolutionPdfName(detectedPdfName);
      }
      const nextPhotos = [...latestUnitSolutionPhotosRef.current, ...uploaded];
      latestUnitSolutionPhotosRef.current = nextPhotos;
      setUnitSolutionPhotos(nextPhotos);
      persistPhotoListImmediately(
        'maths-solution',
        nextPhotos,
        nextPdfName,
        `Added ${uploaded.length} Solution ${uploaded.length === 1 ? 'page' : 'pages'} & saved.`
      );
    } catch {
      setUnitSolutionPhotoError('Could not read the selected Solution PDF or image file. Please try again.');
    } finally {
      setIsProcessingSolutionPhotos(false);
      setSolutionPdfProgress('');
      if (mathsSolutionFileInputRef.current) mathsSolutionFileInputRef.current.value = '';
    }
  };

  const handleMoveMathsSolutionPhoto = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= unitSolutionPhotos.length) return;
    const nextPhotos = [...unitSolutionPhotos];
    const [moved] = nextPhotos.splice(index, 1);
    nextPhotos.splice(targetIdx, 0, moved);
    latestUnitSolutionPhotosRef.current = nextPhotos;
    setUnitSolutionPhotos(nextPhotos);
    persistPhotoListImmediately(
      'maths-solution',
      nextPhotos,
      undefined,
      'Updated Solution page order.'
    );
  };

  const handleAddExtraEnglishChapter = () => {
    const nextNum = portalData.english.length + 1;
    const newId = `ch-${nextNum}-${Date.now()}`;
    const label = `Chapter ${nextNum}`;
    const newChapter = {
      id: newId,
      chapterLabel: label,
      title: label,
      tag: label,
      summary: '',
      notes: '',
      pdfName: '',
      photos: [],
      wordMeanings: [],
      phrases: [],
    };
    const nextData = { ...portalData, english: [...portalData.english, newChapter] };
    commitData(nextData, `Added ${label}.`);
    setSelectedChapterId(newId);
    setCardLabel(newChapter.chapterLabel);
    setCardTitle(newChapter.title);
    setCardTag(newChapter.tag);
    setCardSummary('');
    setCardNotes('');
    setUnitPdfName('');
    setUnitPhotos([]);
    setUnitPhotoError('');
    if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
    setWordRows([{ word: '', meaning: '' }]);
    setPhraseRows([{ phrase: '', meaning: '' }]);
  };

  const handleDeleteEnglishChapter = (chapterId: string) => {
    const remaining = portalData.english.filter((c) => c.id !== chapterId);
    commitData({ ...portalData, english: remaining }, 'Removed English chapter.');
    if (selectedChapterId === chapterId) {
      const nextFirst = remaining[0];
      if (nextFirst) {
        setSelectedChapterId(nextFirst.id);
        setCardLabel(nextFirst.chapterLabel || nextFirst.tag || '');
        setCardTitle(nextFirst.title || '');
        setCardTag(nextFirst.tag || nextFirst.chapterLabel || '');
        setCardSummary(nextFirst.summary || '');
        setCardNotes(nextFirst.notes || '');
        setUnitPdfName(nextFirst.pdfName || '');
        const initialPhotos = (nextFirst.photos || []).map((p) => ({ ...p }));
        setUnitPhotos(initialPhotos);
        setWordRows(
          nextFirst.wordMeanings.length > 0
            ? nextFirst.wordMeanings.map((w) => ({ ...w }))
            : [{ word: '', meaning: '' }]
        );
        setPhraseRows(
          nextFirst.phrases && nextFirst.phrases.length > 0
            ? nextFirst.phrases.map((p) => ({ ...p }))
            : [{ phrase: '', meaning: '' }]
        );
        if (onLoadChapterMedia && initialPhotos.some((p) => !p.imageData)) {
          const ticket = ++mediaFetchTicketRef.current;
          void onLoadChapterMedia({ ownerType: 'english', ownerId: nextFirst.id }).then((hydrated) => {
            if (mediaFetchTicketRef.current === ticket && hydrated.length > 0) {
              setUnitPhotos(hydrated.map((p) => ({ ...p })));
            }
          });
        }
      } else {
        setSelectedChapterId('');
        setCardLabel('');
        setCardTitle('');
        setCardTag('');
        setCardSummary('');
        setCardNotes('');
        setUnitPdfName('');
        setUnitPhotos([]);
        setWordRows([{ word: '', meaning: '' }]);
        setPhraseRows([{ phrase: '', meaning: '' }]);
      }
      setUnitPhotoError('');
      setFormError('');
      if (mathsFileInputRef.current) mathsFileInputRef.current.value = '';
    }
  };

  const openSlotPhotoPicker = (
    scope: 'maths-english' | 'maths-solution' | 'adab' | 'custom',
    index: number,
    mode: 'replace' | 'insert-after'
  ) => {
    slotTargetRef.current = { scope, index, mode };
    if (slotPhotoInputRef.current) {
      slotPhotoInputRef.current.value = '';
      slotPhotoInputRef.current.click();
    }
  };

  const handleSlotPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = slotTargetRef.current;
    slotTargetRef.current = null;
    if (!target) return;

    const files = Array.from(e.target.files || []);
    if (slotPhotoInputRef.current) slotPhotoInputRef.current.value = '';
    if (files.length === 0) return;

    const validFiles = files
      .filter((file) => isPdfFile(file) || file.type.startsWith('image/'))
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      );

    const setErr =
      target.scope === 'maths-english'
        ? setUnitPhotoError
        : target.scope === 'maths-solution'
          ? setUnitSolutionPhotoError
          : target.scope === 'adab'
            ? setAdabFormError
            : setCustomPhotoError;
    const setBusy =
      target.scope === 'maths-english'
        ? setIsProcessingUnitPhotos
        : target.scope === 'maths-solution'
          ? setIsProcessingSolutionPhotos
          : target.scope === 'adab'
            ? setIsProcessingAdabPhotos
            : setIsProcessingCustomPhotos;
    const setProg =
      target.scope === 'maths-english'
        ? setPdfUploadProgress
        : target.scope === 'maths-solution'
          ? setSolutionPdfProgress
          : target.scope === 'adab'
            ? setAdabPdfProgress
            : setCustomPdfProgress;

    setErr('');
    setProg('');

    if (validFiles.length === 0) {
      setErr('Please select a valid image (JPG, PNG, WebP) or PDF file.');
      return;
    }

    setBusy(true);
    try {
      const uploaded: MathsUnitPhoto[] = [];
      let nextPageNo = target.index + 1;
      const prefix =
        target.scope === 'adab'
          ? 'adab-slot'
          : target.scope === 'custom'
            ? 'cphoto-slot'
            : target.scope === 'maths-solution'
              ? 'msol-slot'
              : 'mphoto-slot';

      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        if (isPdfFile(file)) {
          const pdfPages = await renderPdfFileToPhotos(
            file,
            prefix,
            nextPageNo,
            (pageNum, totalPages) => {
              setProg(`Converting PDF page ${pageNum} of ${totalPages}...`);
            }
          );
          uploaded.push(...pdfPages);
          nextPageNo += pdfPages.length;
        } else {
          const imageData = await readAndResizeImageFile(file);
          uploaded.push({
            id: `${prefix}-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: `Page ${nextPageNo}`,
            caption: '',
            imageData,
          });
          nextPageNo += 1;
        }
      }

      const applySplice = (prev: MathsUnitPhoto[]) => {
        const next = [...prev];
        if (target.index < 0 || target.index >= next.length) {
          return [...next, ...uploaded];
        }
        if (target.mode === 'replace') {
          next.splice(target.index, 1, ...uploaded);
        } else {
          next.splice(target.index + 1, 0, ...uploaded);
        }
        return next;
      };

      const actionMsg =
        target.mode === 'replace'
          ? `Replaced Page ${target.index + 1} and saved.`
          : `Added ${uploaded.length} ${uploaded.length === 1 ? 'photo' : 'photos'} after Page ${target.index + 1} and saved.`;

      if (target.scope === 'maths-english') {
        const nextPhotos = applySplice(latestUnitPhotosRef.current);
        latestUnitPhotosRef.current = nextPhotos;
        setUnitPhotos(nextPhotos);
        persistPhotoListImmediately(
          activeTab === 'english' ? 'english' : 'maths',
          nextPhotos,
          undefined,
          actionMsg
        );
      } else if (target.scope === 'maths-solution') {
        const nextPhotos = applySplice(latestUnitSolutionPhotosRef.current);
        latestUnitSolutionPhotosRef.current = nextPhotos;
        setUnitSolutionPhotos(nextPhotos);
        persistPhotoListImmediately('maths-solution', nextPhotos, undefined, actionMsg);
      } else if (target.scope === 'adab') {
        const nextPhotos = applySplice(latestAdabPhotosRef.current);
        latestAdabPhotosRef.current = nextPhotos;
        setAdabChapterPhotos(nextPhotos);
        persistPhotoListImmediately('adab', nextPhotos, undefined, actionMsg);
      } else {
        const nextPhotos = applySplice(latestCustomPhotosRef.current);
        latestCustomPhotosRef.current = nextPhotos;
        setCustomItemPhotos(nextPhotos);
        persistPhotoListImmediately('custom', nextPhotos, undefined, actionMsg);
      }
    } catch {
      setErr('Could not process the selected photo or PDF file. Please try again.');
    } finally {
      setBusy(false);
      setProg('');
    }
  };

  const loadAdabChapterIntoForm = (chapterId: string) => {
    const ch =
      portalData.adabChapters.find((c) => c.id === chapterId) ||
      portalData.adabChapters[0];
    if (!ch) {
      setSelectedAdabChapterId('');
      setAdabChapterNumber('1');
      setAdabChapterLabel('Chapter 1');
      setAdabChapterTitle('');
      setAdabChapterSummary('');
      setAdabPdfName('');
      setAdabChapterPhotos([]);
      setAdabFormError('');
      if (adabFileInputRef.current) adabFileInputRef.current.value = '';
      return;
    }
    setSelectedAdabChapterId(ch.id);
    setAdabChapterNumber(String(ch.chapterNumber || 1));
    setAdabChapterLabel(ch.chapterLabel || `Chapter ${ch.chapterNumber || 1}`);
    setAdabChapterTitle(ch.title || '');
    setAdabChapterSummary(ch.summary || '');
    setAdabPdfName(ch.pdfName || '');
    const initialPhotos = (ch.photos || []).map((p) => ({ ...p }));
    setAdabChapterPhotos(initialPhotos);
    setAdabFormError('');
    if (adabFileInputRef.current) adabFileInputRef.current.value = '';

    if (onLoadChapterMedia && initialPhotos.some((p) => !p.imageData)) {
      const ticket = ++mediaFetchTicketRef.current;
      void onLoadChapterMedia({ ownerType: 'adab', ownerId: ch.id }).then((hydrated) => {
        if (mediaFetchTicketRef.current === ticket && hydrated.length > 0) {
          setAdabChapterPhotos(hydrated.map((p) => ({ ...p })));
        }
      });
    }
  };

  const handleAddAdabChapter = () => {
    const highestNum = portalData.adabChapters.reduce(
      (max, ch) => Math.max(max, ch.chapterNumber || 0),
      0
    );
    const nextNum = highestNum + 1;
    const newId = `adab-ch-${nextNum}-${Date.now()}`;
    const label = `Chapter ${nextNum}`;
    const newChapter = {
      id: newId,
      chapterNumber: nextNum,
      chapterLabel: label,
      title: label,
      summary: '',
      pdfName: '',
      photos: [],
      hidden: false,
    };
    const nextChapters = [...portalData.adabChapters, newChapter];
    commitData({ ...portalData, adabChapters: nextChapters }, `Added ${label}.`);
    setSelectedAdabChapterId(newId);
    setAdabChapterNumber(String(nextNum));
    setAdabChapterLabel(label);
    setAdabChapterTitle(newChapter.title);
    setAdabChapterSummary('');
    setAdabPdfName('');
    setAdabChapterPhotos([]);
    setAdabFormError('');
    if (adabFileInputRef.current) adabFileInputRef.current.value = '';
  };

  const handleAdabChapterPhotoFilesChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setAdabFormError('');
    setAdabPdfProgress('');
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validFiles = files
      .filter((file) => isPdfFile(file) || file.type.startsWith('image/'))
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      );
    if (validFiles.length === 0) {
      setAdabFormError('Please select a PDF file or valid image files (JPG, PNG, WebP).');
      if (adabFileInputRef.current) adabFileInputRef.current.value = '';
      return;
    }

    if (validFiles.length < files.length) {
      setAdabFormError('Some unsupported files were skipped.');
    }

    setIsProcessingAdabPhotos(true);
    try {
      const uploaded: MathsUnitPhoto[] = [];
      let nextPageNo = latestAdabPhotosRef.current.length + 1;
      let detectedPdfName = '';
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        if (isPdfFile(file)) {
          if (!detectedPdfName) {
            detectedPdfName = file.name.replace(/\.pdf$/i, '').trim();
          }
          const pdfPages = await renderPdfFileToPhotos(
            file,
            'adab-pdf',
            nextPageNo,
            (pageNum, totalPages) => {
              setAdabPdfProgress(`Converting PDF page ${pageNum} of ${totalPages}...`);
            }
          );
          uploaded.push(...pdfPages);
          nextPageNo += pdfPages.length;
        } else {
          const imageData = await readAndResizeImageFile(file);
          uploaded.push({
            id: `adab-page-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: `Page ${nextPageNo}`,
            caption: '',
            imageData,
          });
          nextPageNo += 1;
        }
      }
      const nextPdfName =
        detectedPdfName && !adabPdfName.trim() ? detectedPdfName : adabPdfName.trim();
      if (detectedPdfName && !adabPdfName.trim()) {
        setAdabPdfName(detectedPdfName);
      }
      const nextPhotos = [...latestAdabPhotosRef.current, ...uploaded];
      latestAdabPhotosRef.current = nextPhotos;
      setAdabChapterPhotos(nextPhotos);
      persistPhotoListImmediately(
        'adab',
        nextPhotos,
        nextPdfName,
        `Added ${uploaded.length} ${uploaded.length === 1 ? 'page' : 'pages'} & saved.`
      );
    } catch {
      setAdabFormError('Could not process one of the selected files. Please try again.');
    } finally {
      setIsProcessingAdabPhotos(false);
      setAdabPdfProgress('');
      if (adabFileInputRef.current) adabFileInputRef.current.value = '';
    }
  };

  const handleMoveAdabChapterPhoto = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= adabChapterPhotos.length) return;
    const nextPhotos = [...adabChapterPhotos];
    const [moved] = nextPhotos.splice(index, 1);
    nextPhotos.splice(targetIdx, 0, moved);
    latestAdabPhotosRef.current = nextPhotos;
    setAdabChapterPhotos(nextPhotos);
    persistPhotoListImmediately('adab', nextPhotos, undefined, 'Updated page order.');
  };

  const handleSaveAdabChapter = (e: React.FormEvent) => {
    e.preventDefault();
    setAdabFormError('');
    if (!selectedAdabChapterId) {
      setAdabFormError('Please add or select a chapter first.');
      return;
    }

    const idx = portalData.adabChapters.findIndex(
      (ch) => ch.id === selectedAdabChapterId
    );
    if (idx === -1) return;

    const parsedNum = parseInt(adabChapterNumber, 10);
    const chapterNum =
      Number.isFinite(parsedNum) && parsedNum >= 1
        ? parsedNum
        : portalData.adabChapters[idx].chapterNumber || idx + 1;

    const oldDefaultLabel = `Chapter ${portalData.adabChapters[idx].chapterNumber}`;
    const trimmedLabel = adabChapterLabel.trim();
    const nextLabel =
      !trimmedLabel || trimmedLabel === oldDefaultLabel
        ? `Chapter ${chapterNum}`
        : trimmedLabel;
    const oldDefaultTitle = oldDefaultLabel;
    const trimmedTitle = adabChapterTitle.trim();
    const nextTitle =
      !trimmedTitle || trimmedTitle === oldDefaultTitle ? nextLabel : trimmedTitle;

    const nextChapters = portalData.adabChapters.map((ch) =>
      ch.id === selectedAdabChapterId
        ? {
            ...ch,
            chapterNumber: chapterNum,
            chapterLabel: nextLabel,
            title: nextTitle,
            summary: adabChapterSummary.trim(),
            pdfName: adabPdfName.trim(),
            photos: adabChapterPhotos.map((p, pageIdx) => ({
              ...p,
              title: `Page ${pageIdx + 1}`,
              caption: '',
            })),
          }
        : ch
    );

    const sortedChapters = [...nextChapters].sort(
      (a, b) => a.chapterNumber - b.chapterNumber
    );

    setAdabChapterNumber(String(chapterNum));
    setAdabChapterLabel(nextLabel);
    setAdabChapterTitle(nextTitle);
    commitData(
      { ...portalData, adabChapters: sortedChapters },
      `Saved ${nextLabel}.`
    );
  };

  const handleDeleteAdabChapter = (chapterId: string) => {
    const remaining = portalData.adabChapters.filter((ch) => ch.id !== chapterId);
    commitData(
      { ...portalData, adabChapters: remaining },
      'Removed Adab chapter.'
    );
    if (selectedAdabChapterId === chapterId) {
      const nextFirst = remaining[0];
      if (nextFirst) {
        setSelectedAdabChapterId(nextFirst.id);
        setAdabChapterNumber(String(nextFirst.chapterNumber));
        setAdabChapterLabel(nextFirst.chapterLabel);
        setAdabChapterTitle(nextFirst.title);
        setAdabChapterSummary(nextFirst.summary);
        setAdabPdfName(nextFirst.pdfName || '');
        setAdabChapterPhotos((nextFirst.photos || []).map((p) => ({ ...p })));
      } else {
        setSelectedAdabChapterId('');
        setAdabChapterNumber('1');
        setAdabChapterLabel('Chapter 1');
        setAdabChapterTitle('');
        setAdabChapterSummary('');
        setAdabPdfName('');
        setAdabChapterPhotos([]);
      }
      setAdabFormError('');
      if (adabFileInputRef.current) adabFileInputRef.current.value = '';
    }
  };

  const handleMoveAdabChapter = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= portalData.adabChapters.length) return;
    const next = [...portalData.adabChapters];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    commitData({ ...portalData, adabChapters: next }, 'Updated chapter order.');
  };

  const handleAddCustomSubject = (e: React.FormEvent) => {
    e.preventDefault();
    setSubjectFormError('');
    const name = newSubjectName.trim();
    if (!name) {
      setSubjectFormError('Please enter a subject name.');
      return;
    }
    const duplicate = portalData.customSubjects.some(
      (s) => s.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      setSubjectFormError('This subject already exists.');
      return;
    }
    const now = Date.now();
    const newId = `subj-${now}`;
    const parsedCount = parseInt(newSubjectChapterCount, 10);
    const chapterCount = Number.isFinite(parsedCount)
      ? Math.max(1, Math.min(20, parsedCount))
      : 4;
    const chapterBoxes = Array.from({ length: chapterCount }, (_, idx) => {
      const num = idx + 1;
      return {
        id: `sec-${now}-${num}`,
        label: `Chapter ${num}`,
        title: `${name} Chapter ${num}`,
        summary: '',
        notes: '',
        pdfName: '',
        photos: [],
        hidden: false,
      };
    });
    const newSubj: CustomSubject = {
      id: newId,
      name,
      sections: chapterBoxes,
    };
    commitData(
      { ...portalData, customSubjects: [...portalData.customSubjects, newSubj] },
      `Added "${name}" with ${chapterCount} chapter ${chapterCount === 1 ? 'box' : 'boxes'}.`
    );
    setNewSubjectName('');
    setNewSubjectChapterCount('4');
    setSelectedCustomSubjectId(newId);
    loadSectionIntoForm(newSubj, chapterBoxes[0].id);
  };

  const handleAddSectionToCustomSubject = () => {
    const subjIdx = portalData.customSubjects.findIndex((s) => s.id === selectedCustomSubjectId);
    if (subjIdx === -1) return;
    const subj = portalData.customSubjects[subjIdx];
    const nextNum = subj.sections.length + 1;
    const newSecId = `sec-${Date.now()}-${nextNum}`;
    const newSec = {
      id: newSecId,
      label: `Chapter ${nextNum}`,
      title: `${subj.name} Chapter ${nextNum}`,
      summary: '',
      notes: '',
      pdfName: '',
      photos: [],
      hidden: false,
    };
    const nextSubj = { ...subj, sections: [...subj.sections, newSec] };
    const nextSubjects = [...portalData.customSubjects];
    nextSubjects[subjIdx] = nextSubj;
    commitData(
      { ...portalData, customSubjects: nextSubjects },
      `Added Chapter ${nextNum} to ${subj.name}.`
    );
    loadSectionIntoForm(nextSubj, newSecId);
  };

  const handleDeleteSectionFromCustomSubject = (subjectId: string, sectionId: string) => {
    const subjIdx = portalData.customSubjects.findIndex((s) => s.id === subjectId);
    if (subjIdx === -1) return;
    const subj = portalData.customSubjects[subjIdx];
    const nextSections = subj.sections.filter((sec) => sec.id !== sectionId);
    const nextSubj = { ...subj, sections: nextSections };
    const nextSubjects = [...portalData.customSubjects];
    nextSubjects[subjIdx] = nextSubj;
    commitData(
      { ...portalData, customSubjects: nextSubjects },
      `Removed chapter from ${subj.name}.`
    );
    if (selectedCustomSubjectId === subjectId && selectedSectionId === sectionId) {
      if (nextSections[0]) {
        loadSectionIntoForm(nextSubj, nextSections[0].id);
      } else {
        setSelectedSectionId('');
        setCustomItemLabel('');
        setCustomItemTitle('');
        setCustomItemSummary('');
        setCustomItemNotes('');
        setCustomItemPdfName('');
        setCustomItemPhotos([]);
        setCustomPhotoError('');
        if (customFileInputRef.current) customFileInputRef.current.value = '';
      }
    }
  };

  const handleCustomPhotoFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomPhotoError('');
    setCustomPdfProgress('');
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validFiles = files
      .filter((file) => isPdfFile(file) || file.type.startsWith('image/'))
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      );
    if (validFiles.length === 0) {
      setCustomPhotoError('Please select a PDF file or valid image files (JPG, PNG, WebP).');
      if (customFileInputRef.current) customFileInputRef.current.value = '';
      return;
    }

    if (validFiles.length < files.length) {
      setCustomPhotoError('Some unsupported files were skipped.');
    }

    setIsProcessingCustomPhotos(true);
    try {
      const uploaded: MathsUnitPhoto[] = [];
      let nextPageNo = latestCustomPhotosRef.current.length + 1;
      let detectedPdfName = '';
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        if (isPdfFile(file)) {
          if (!detectedPdfName) {
            detectedPdfName = file.name.replace(/\.pdf$/i, '').trim();
          }
          const pdfPages = await renderPdfFileToPhotos(
            file,
            'cpdf',
            nextPageNo,
            (pageNum, totalPages) => {
              setCustomPdfProgress(`Converting PDF page ${pageNum} of ${totalPages}...`);
            }
          );
          uploaded.push(...pdfPages);
          nextPageNo += pdfPages.length;
        } else {
          const imageData = await readAndResizeImageFile(file);
          uploaded.push({
            id: `cphoto-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: `Page ${nextPageNo}`,
            caption: '',
            imageData,
          });
          nextPageNo += 1;
        }
      }
      const nextPdfName =
        detectedPdfName && !customItemPdfName.trim() ? detectedPdfName : customItemPdfName.trim();
      if (detectedPdfName && !customItemPdfName.trim()) {
        setCustomItemPdfName(detectedPdfName);
      }
      const nextPhotos = [...latestCustomPhotosRef.current, ...uploaded];
      latestCustomPhotosRef.current = nextPhotos;
      setCustomItemPhotos(nextPhotos);
      persistPhotoListImmediately(
        'custom',
        nextPhotos,
        nextPdfName,
        `Added ${uploaded.length} ${uploaded.length === 1 ? 'page' : 'pages'} & saved.`
      );
    } catch {
      setCustomPhotoError('Could not read the selected PDF or image file. Please try again.');
    } finally {
      setIsProcessingCustomPhotos(false);
      setCustomPdfProgress('');
      if (customFileInputRef.current) customFileInputRef.current.value = '';
    }
  };

  const handleMoveCustomPhoto = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= customItemPhotos.length) return;
    const nextPhotos = [...customItemPhotos];
    const [moved] = nextPhotos.splice(index, 1);
    nextPhotos.splice(targetIdx, 0, moved);
    latestCustomPhotosRef.current = nextPhotos;
    setCustomItemPhotos(nextPhotos);
    persistPhotoListImmediately('custom', nextPhotos, undefined, 'Updated page order.');
  };

  const handleSaveCustomSection = () => {
    const subjIdx = portalData.customSubjects.findIndex((s) => s.id === selectedCustomSubjectId);
    if (subjIdx === -1) return;
    const subj = portalData.customSubjects[subjIdx];
    const secIdx = subj.sections.findIndex((s) => s.id === selectedSectionId);
    if (secIdx === -1) return;

    const nextSections = [...subj.sections];
    nextSections[secIdx] = {
      ...nextSections[secIdx],
      label: customItemLabel.trim() || nextSections[secIdx].label || `Chapter ${secIdx + 1}`,
      title: customItemTitle.trim() || customItemLabel.trim() || `Chapter ${secIdx + 1}`,
      summary: customItemSummary.trim(),
      notes: customItemNotes.trim(),
      pdfName: customItemPdfName.trim(),
      photos: customItemPhotos.map((p, pageIdx) => ({
        ...p,
        title: `Page ${pageIdx + 1}`,
        caption: '',
      })),
    };
    const nextSubjects = [...portalData.customSubjects];
    nextSubjects[subjIdx] = { ...subj, sections: nextSections };
    commitData({ ...portalData, customSubjects: nextSubjects }, `Saved ${subj.name} chapter.`);
  };

  const handleDeleteCustomSubject = (subjectId: string) => {
    const nextCustomHidden = { ...portalData.hiddenSubjects.custom };
    delete nextCustomHidden[subjectId];
    const remaining = portalData.customSubjects.filter((s) => s.id !== subjectId);
    commitData(
      {
        ...portalData,
        customSubjects: remaining,
        hiddenSubjects: { ...portalData.hiddenSubjects, custom: nextCustomHidden },
      },
      'Removed custom subject.'
    );
    if (selectedCustomSubjectId === subjectId) {
      if (remaining[0]) {
        setSelectedCustomSubjectId(remaining[0].id);
        loadSectionIntoForm(remaining[0], remaining[0].sections[0]?.id || '');
      } else {
        setSelectedCustomSubjectId(null);
      }
    }
  };

  const handleAddAdmissionNo = (e: React.FormEvent) => {
    e.preventDefault();
    setAdmissionFormError('');
    const code = admissionNoInput.trim();
    const pass = admissionPasswordInput.trim();
    const studentName = studentNameInput.trim();

    if (!code) {
      setAdmissionFormError('Please enter an Admission No.');
      return;
    }
    if (code.toUpperCase() === 'ADMIN') {
      setAdmissionFormError('ADMIN is reserved for Administrator login.');
      return;
    }
    if (!pass) {
      setAdmissionFormError('Please enter a password for this Admission No.');
      return;
    }

    const exists = portalData.admissionNumbers.some(
      (item) => item.admissionNo.toLowerCase() === code.toLowerCase()
    );
    if (exists) {
      setAdmissionFormError('This Admission No is already registered.');
      return;
    }

    const nextAdmissions = [
      ...portalData.admissionNumbers,
      {
        admissionNo: code,
        password: pass,
        studentName,
        className: studentClassInput.trim(),
        phone: studentPhoneInput.trim(),
        bio: '',
        profilePhoto: '',
        allowMessage: false,
      },
    ].sort((a, b) => compareAdmissionNumbers(a.admissionNo, b.admissionNo));

    commitData(
      {
        ...portalData,
        admissionNumbers: nextAdmissions,
      },
      `Added Admission No "${code}" with password.`
    );
    setAdmissionNoInput('');
    setAdmissionPasswordInput('');
    setShowAdmissionPassInput(false);
    setStudentNameInput('');
    setStudentClassInput('');
    setStudentPhoneInput('');
  };

  const handleUpdateAdmissionPassword = (code: string) => {
    const nextPass = editingAdPass.trim();
    if (!nextPass) {
      setAdmissionFormError('Password cannot be empty.');
      return;
    }
    const nowLabel = new Date().toLocaleString();
    const nextList = portalData.admissionNumbers.map((item) =>
      item.admissionNo.toLowerCase() === code.toLowerCase()
        ? { ...item, password: nextPass, passwordUpdatedAt: nowLabel }
        : item
    );
    commitData({ ...portalData, admissionNumbers: nextList }, `Updated password for "${code}".`);
    setEditingAdNo(null);
    setEditingAdPass('');
  };

  const handleUpdateAdmissionProfile = (code: string) => {
    const nowLabel = new Date().toLocaleString();
    const nextList = portalData.admissionNumbers.map((item) =>
      item.admissionNo.toLowerCase() === code.toLowerCase()
        ? {
            ...item,
            studentName: editingProfileName.trim(),
            className: editingProfileClass.trim(),
            phone: editingProfilePhone.trim(),
            bio: editingProfileBio.trim(),
            profileUpdatedAt: nowLabel,
          }
        : item
    );
    commitData({ ...portalData, admissionNumbers: nextList }, `Updated profile for "${code}".`);
    setEditingProfileAdNo(null);
  };

  const handleRemoveAdmissionNo = (code: string) => {
    commitData(
      {
        ...portalData,
        admissionNumbers: portalData.admissionNumbers.filter(
          (item) => item.admissionNo.toLowerCase() !== code.toLowerCase()
        ),
      },
      `Removed Admission No "${code}".`
    );
  };

  const handleResetStudentKusruthiMark = (code: string) => {
    commitData(
      {
        ...portalData,
        admissionNumbers: portalData.admissionNumbers.map((item) =>
          item.admissionNo.toLowerCase() === code.toLowerCase()
            ? { ...item, kusruthiMarks: 0 }
            : item
        ),
      },
      `Reset Kusruthi marks for Admission No "${code}".`
    );
  };

  const handleClearAllKusruthiMarks = () => {
    commitData(
      {
        ...portalData,
        admissionNumbers: portalData.admissionNumbers.map((item) => ({
          ...item,
          kusruthiMarks: 0,
        })),
      },
      'Cleared all Kusruthi marks.'
    );
  };

  const handleClearAllKusruthiQuestions = () => {
    commitData(
      {
        ...portalData,
        kusruthiQuestions: [],
      },
      'Cleared all Kusruthi questions.'
    );
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    setMessageFormError('');
    const title = messageTitleInput.trim() || 'Admin Message';
    const body = messageBodyInput.trim();
    if (!body) {
      setMessageFormError('Please enter a message.');
      return;
    }
    const targetAdNo = messageTargetAdNo.trim();
    if (messageAudience === 'own' && !targetAdNo) {
      setMessageFormError('Please enter or select an Admission No for "Your Own".');
      return;
    }

    const newMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      time: new Date().toLocaleString(),
      audience: messageAudience,
      targetAdmissionNo: messageAudience === 'own' ? targetAdNo : '',
    };
    commitData(
      { ...portalData, messages: [newMsg, ...portalData.messages] },
      messageAudience === 'own'
        ? `Message sent to Admission No "${targetAdNo}".`
        : 'Message sent to all.'
    );
    setMessageTitleInput('');
    setMessageBodyInput('');
  };

  const handleDeleteMessage = (messageId: string) => {
    commitData(
      { ...portalData, messages: portalData.messages.filter((m) => m.id !== messageId) },
      'Message deleted.'
    );
  };

  const handleToggleStudentMessageAllow = (code: string, allowed: boolean) => {
    const nextList = portalData.admissionNumbers.map((item) =>
      item.admissionNo.toLowerCase() === code.toLowerCase()
        ? { ...item, allowMessage: allowed }
        : item
    );
    commitData(
      { ...portalData, admissionNumbers: nextList },
      allowed
        ? `Allowed "${code}" to send messages to Admin.`
        : `Blocked "${code}" from sending messages to Admin.`
    );
  };

  const handleSetAllStudentMessageAllow = (allowed: boolean) => {
    if (portalData.admissionNumbers.length === 0) return;
    const nextList = portalData.admissionNumbers.map((item) => ({
      ...item,
      allowMessage: allowed,
    }));
    commitData(
      { ...portalData, admissionNumbers: nextList },
      allowed
        ? 'Allowed all students to message Admin.'
        : 'Blocked all students from messaging Admin.'
    );
  };

  const handleDeleteStudentMessage = (studentMessageId: string) => {
    commitData(
      {
        ...portalData,
        studentMessages: portalData.studentMessages.filter((m) => m.id !== studentMessageId),
      },
      'Student message deleted.'
    );
  };

  const handleReplyToStudent = (admissionNo: string) => {
    setMessageAudience('own');
    setMessageTargetAdNo(admissionNo);
    setMessageFormError('');
    setShowSideMessageCenter(true);
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFormError('');
    const nextPass = newAdminPassword.trim();
    const confirmPass = confirmAdminPassword.trim();
    if (!nextPass) {
      setPasswordFormError('Please enter a new Admin password.');
      return;
    }
    if (nextPass !== confirmPass) {
      setPasswordFormError('Passwords do not match.');
      return;
    }
    commitData({ ...portalData, adminKey: nextPass }, 'Admin password updated.');
    setNewAdminPassword('');
    setConfirmAdminPassword('');
  };

  const handleResetTargetSubject = () => {
    if (activeTab === 'maths') {
      const resetMaths = normalizePortalData({ ...portalData, maths: DEFAULT_DATA.maths }).maths;
      commitData({ ...portalData, maths: resetMaths }, 'Maths units reset to defaults.');
      setSelectedUnitId(resetMaths[0].id);
      loadUnitIntoForm(resetMaths[0].id);
    } else if (activeTab === 'english') {
      const resetEnglish = normalizePortalData({ ...portalData, english: DEFAULT_DATA.english }).english;
      commitData({ ...portalData, english: resetEnglish }, 'English chapters reset to defaults.');
      setSelectedChapterId(resetEnglish[0].id);
      loadChapterIntoForm(resetEnglish[0].id);
    } else if (activeTab === 'adab') {
      const resetAdab = normalizePortalData({
        ...portalData,
        adabChapters: DEFAULT_DATA.adabChapters,
      }).adabChapters;
      commitData(
        { ...portalData, adabChapters: resetAdab, adabPhotos: [] },
        'Adab chapters reset to defaults.'
      );
      if (resetAdab[0]) {
        setSelectedAdabChapterId(resetAdab[0].id);
        setAdabChapterNumber(String(resetAdab[0].chapterNumber));
        setAdabChapterLabel(resetAdab[0].chapterLabel);
        setAdabChapterTitle(resetAdab[0].title);
        setAdabChapterSummary(resetAdab[0].summary);
        setAdabChapterPhotos([]);
      }
    } else if (activeTab === 'subjects') {
      const resetScience = {
        ...DEFAULT_SCIENCE_SUBJECT,
        sections: DEFAULT_SCIENCE_SUBJECT.sections.map((sec) => ({ ...sec, photos: [] })),
      };
      commitData(
        {
          ...portalData,
          customSubjects: [resetScience],
          scienceSeeded: true,
          hiddenSubjects: { ...portalData.hiddenSubjects, custom: {} },
        },
        'Subjects reset to Science default.'
      );
      setSelectedCustomSubjectId(resetScience.id);
      if (resetScience.sections[0]) {
        loadSectionIntoForm(resetScience, resetScience.sections[0].id);
      }
    } else if (activeTab === 'admission') {
      commitData({ ...portalData, admissionNumbers: [] }, 'Admission numbers cleared.');
    } else if (activeTab === 'kusruthi') {
      commitData(
        {
          ...portalData,
          kusruthiQuestions: [],
          admissionNumbers: portalData.admissionNumbers.map((item) => ({
            ...item,
            kusruthiMarks: 0,
          })),
        },
        'Kusruthi marks and question history cleared.'
      );
    } else if (activeTab === 'message') {
      commitData(
        { ...portalData, messages: [], studentMessages: [] },
        'All messages cleared.'
      );
    } else if (activeTab === 'customize') {
      commitData(
        { ...portalData, siteCustomization: { ...DEFAULT_SITE_CUSTOMIZATION } },
        'Website appearance reset to defaults.'
      );
    } else if (activeTab === 'password') {
      commitData({ ...portalData, adminKey: DEFAULT_ADMIN_KEY }, 'Admin password reset to default.');
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'maths', label: 'Maths', icon: <SquareRadical className="w-4 h-4" /> },
    { id: 'english', label: 'English', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'adab', label: 'Adab', icon: <Images className="w-4 h-4" /> },
    { id: 'subjects', label: 'Subjects', icon: <FolderPlus className="w-4 h-4" /> },
    { id: 'admission', label: 'Admission No', icon: <IdCard className="w-4 h-4" /> },
    { id: 'kusruthi', label: 'MIND YOU LOGIC', icon: <Brain className="w-4 h-4" /> },
    { id: 'message', label: 'Message', icon: <Mail className="w-4 h-4" /> },
    { id: 'customize', label: 'Site Studio', icon: <Palette className="w-4 h-4" /> },
    { id: 'database', label: 'Database', icon: <Database className="w-4 h-4" /> },
    { id: 'password', label: 'Password', icon: <Key className="w-4 h-4" /> },
  ];

  const visibilityRows = [
    {
      key: 'out-of-syllabus',
      label: 'OUT OF SYLLABUS',
      hidden: isSubjectHidden('out-of-syllabus'),
    },
    {
      key: 'english-course',
      label: 'Learn English (With Pictures)',
      hidden: isSubjectHidden('english-course'),
    },
    {
      key: 'kusruthi-questions',
      label: 'MIND YOU LOGIC',
      hidden: isSubjectHidden('kusruthi-questions'),
    },
    { key: 'english', label: 'English', hidden: isSubjectHidden('english') },
    { key: 'maths', label: 'Maths', hidden: isSubjectHidden('maths') },
    { key: 'adab', label: 'Adab', hidden: isSubjectHidden('adab') },
    ...portalData.customSubjects.map((s) => ({
      key: s.id,
      label: s.name,
      hidden: isSubjectHidden(s.id),
    })),
  ];

  const selectedCustomSubj =
    portalData.customSubjects.find((s) => s.id === selectedCustomSubjectId) || null;
  const scienceHeaderSubject = portalData.customSubjects.find(
    (s) => s.id === 'subj-science' || s.name.trim().toLowerCase() === 'science'
  );

  return (
    <section className="min-h-screen w-full admin-bg animate-gradient-slow p-3 sm:p-5 pb-24">
      <div className="w-full space-y-5 animate-fade-up">
        {/* Admin Header */}
        <header className="glass-panel rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full overflow-hidden shadow-lg ring-2 ring-white/40 shrink-0">
              <img
                src={
                  portalData.siteCustomization?.loginLogoUrl ||
                  '/assets/aistudio/wafd_logo_aa791aab.png'
                }
                alt={portalData.siteCustomization?.portalName || 'Wafd Portal'}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-300/20 text-amber-200">
                  Admin Control Panel
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold border ${
                    saveStatus.isError
                      ? 'bg-rose-500/25 text-rose-200 border-rose-300/35'
                      : 'bg-emerald-400/20 text-emerald-200 border-emerald-300/30'
                  }`}
                >
                  {saveStatus.isError ? (
                    <TriangleAlert className="w-3 h-3" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                  <span>{saveStatus.text}</span>
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                Portal Content Editor
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleHeaderOpenSubject('out-of-syllabus')}
              className="px-4 py-2.5 rounded-2xl bg-indigo-400/20 hover:bg-indigo-400/30 border border-indigo-300/35 text-indigo-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Compass className="w-4 h-4" />
              <span>OUT OF SYLLABUS</span>
            </button>
            <button
              type="button"
              onClick={() => handleHeaderOpenSubject('maths')}
              className="px-4 py-2.5 rounded-2xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <SquareRadical className="w-4 h-4" />
              <span>Maths</span>
            </button>
            <button
              type="button"
              onClick={() => handleHeaderOpenSubject('english')}
              className="px-4 py-2.5 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <BookOpen className="w-4 h-4" />
              <span>English</span>
            </button>
            <button
              type="button"
              onClick={() => handleHeaderOpenSubject('adab')}
              className="px-4 py-2.5 rounded-2xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/35 text-emerald-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Images className="w-4 h-4" />
              <span>Adab</span>
            </button>
            {scienceHeaderSubject && (
              <button
                type="button"
                onClick={() => {
                  if (isSubjectHidden(scienceHeaderSubject.id)) {
                    showToast('Science is hidden. Click Show first to open it.');
                    return;
                  }
                  onOpenSubject(scienceHeaderSubject.id);
                }}
                className="px-4 py-2.5 rounded-2xl bg-teal-400/20 hover:bg-teal-400/30 border border-teal-300/35 text-teal-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <FlaskConical className="w-4 h-4" />
                <span>{scienceHeaderSubject.name}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeTab('customize')}
              className="px-4 py-2.5 rounded-2xl bg-fuchsia-400/20 hover:bg-fuchsia-400/30 border border-fuchsia-300/35 text-fuchsia-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Palette className="w-4 h-4" />
              <span>Site Studio</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('database')}
              className="px-4 py-2.5 rounded-2xl bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/35 text-sky-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Database className="w-4 h-4" />
              <span>Database</span>
            </button>
            <button
              type="button"
              onClick={handleResetTargetSubject}
              className="px-4 py-2.5 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-200 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Section</span>
            </button>
            <button
              type="button"
              onClick={onLock}
              className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Mode Switcher Tabs */}
        <div className="glass-panel rounded-2xl p-2 inline-flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onChangeTab(tab.id);
                  if (tab.id === 'admission' || tab.id === 'password') {
                    void onRefreshPortalData?.();
                  }
                }}
                className={
                  active
                    ? 'px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-bold text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer'
                    : 'px-5 py-2.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer'
                }
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Saved Admission Nos Bar directly visible in Admin Panel */}
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <IdCard className="w-4 h-4 text-emerald-200" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                Saved Admission Nos
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-200">
                {portalData.admissionNumbers.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {portalData.admissionNumbers.length === 0 ? (
                <span className="text-sm text-white/75">No Admission Numbers registered yet.</span>
              ) : (
                portalData.admissionNumbers.map((item) => (
                  <span
                    key={item.admissionNo}
                    className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    {item.profilePhoto && (
                      <img
                        src={item.profilePhoto}
                        alt={item.studentName || item.admissionNo}
                        className="w-5 h-5 rounded-full object-cover shrink-0"
                      />
                    )}
                    <span>
                      {item.admissionNo}
                      {item.studentName ? ` — ${item.studentName}` : ''}
                      {item.className ? ` (${item.className})` : ''}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 text-xs font-bold">
                      Marks: {item.kusruthiMarks || 0}
                    </span>
                  </span>
                ))
              )}
            </div>
            <div className="sm:ml-auto flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
              <button
                type="button"
                onClick={() => onChangeTab('admission')}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
              >
                Manage Admission Nos
              </button>
            </div>
          </div>
        </div>

        {/* Save Toast Banner */}
        {toastMsg && (
          <div className="rounded-2xl bg-emerald-400/25 border border-emerald-300/40 px-4 py-3 text-sm font-semibold text-emerald-100 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Editor Grid */}
        {activeTab === 'database' ? (
          <div className="glass-card rounded-3xl p-6 shadow-xl">
            <DatabaseVaultPanel
              authToken={authToken}
              portalData={portalData}
              onVerifyAdminPassword={onRevealPasswords}
              onToast={showToast}
            />
          </div>
        ) : activeTab === 'customize' ? (
          <div className="glass-card rounded-3xl p-6 shadow-xl">
            <WebsiteStudioPanel
              customization={portalData.siteCustomization}
              onSaveCustomization={(nextCustomization, msg) =>
                commitData({ ...portalData, siteCustomization: nextCustomization }, msg)
              }
            />
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Editor Form */}
          <div className="lg:col-span-5 glass-card rounded-3xl p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 mb-5">
              <h3 className="font-display text-xl font-bold flex items-center gap-2">
                {activeTab === 'maths' && (
                  <>
                    <Pen className="w-4 h-4 text-amber-300" />
                    <span>Edit Maths Unit</span>
                  </>
                )}
                {activeTab === 'english' && (
                  <>
                    <Pen className="w-4 h-4 text-amber-300" />
                    <span>Edit English Chapter</span>
                  </>
                )}
                {activeTab === 'adab' && (
                  <>
                    <Images className="w-4 h-4 text-emerald-300" />
                    <span>Edit Adab Chapter</span>
                  </>
                )}
                {activeTab === 'subjects' && (
                  <>
                    <FolderPlus className="w-4 h-4 text-emerald-300" />
                    <span>Manage Subjects</span>
                  </>
                )}
                {activeTab === 'admission' && (
                  <>
                    <IdCard className="w-4 h-4 text-emerald-300" />
                    <span>Register Admission No</span>
                  </>
                )}
                {activeTab === 'kusruthi' && (
                  <>
                    <Brain className="w-4 h-4 text-amber-300" />
                    <span>MIND YOU LOGIC Scoreboard</span>
                  </>
                )}
                {activeTab === 'message' && (
                  <>
                    <Mail className="w-4 h-4 text-amber-300" />
                    <span>Send Admin Message</span>
                  </>
                )}
                {activeTab === 'password' && (
                  <>
                    <Key className="w-4 h-4 text-amber-300" />
                    <span>Change Admin Password</span>
                  </>
                )}
              </h3>
              {(activeTab === 'maths' || activeTab === 'english' || activeTab === 'adab') && (
                <button
                  type="button"
                  onClick={() => {
                    if (activeTab === 'maths') loadUnitIntoForm(selectedUnitId);
                    else if (activeTab === 'english') loadChapterIntoForm(selectedChapterId);
                    else loadAdabChapterIntoForm(selectedAdabChapterId);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white/85 transition-colors cursor-pointer"
                >
                  Reset Form
                </button>
              )}
            </div>

            {/* Maths / English Form */}
            {(activeTab === 'maths' || activeTab === 'english') && (
              <form onSubmit={handleSaveContentForm} className="space-y-4" noValidate>
                {activeTab === 'maths' ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="adminUnitSelect"
                        className="block text-xs font-semibold uppercase tracking-wider text-white/85"
                      >
                        Select Unit
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleAddExtraMathsUnit}
                          className="px-3 py-1 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Unit</span>
                        </button>
                        {selectedUnitId &&
                          selectedUnitId !== 'maths-intro' &&
                          portalData.maths.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMathsUnit(selectedUnitId)}
                              className="px-3 py-1 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove Unit</span>
                            </button>
                          )}
                      </div>
                    </div>
                    <select
                      id="adminUnitSelect"
                      value={selectedUnitId}
                      onChange={(e) => loadUnitIntoForm(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900/80 border border-white/25 text-white focus:outline-none focus:ring-2 focus:ring-cyan-300 text-sm font-semibold"
                    >
                      {portalData.maths.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitLabel || u.tag} — {u.title}{u.hidden ? ' (Hidden)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="adminChapterSelect"
                        className="block text-xs font-semibold uppercase tracking-wider text-white/85"
                      >
                        Select Chapter
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleAddExtraEnglishChapter}
                          className="px-3 py-1 rounded-xl bg-amber-300/20 hover:bg-amber-300/30 border border-amber-300/35 text-amber-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Chapter</span>
                        </button>
                        {selectedChapterId && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEnglishChapter(selectedChapterId)}
                            className="px-3 py-1 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Chapter</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {portalData.english.length === 0 ? (
                      <div className="rounded-xl bg-slate-950/45 border border-white/15 p-3 text-xs text-white/75">
                        No English chapters yet. Click Add Chapter to create Chapter 1.
                      </div>
                    ) : (
                      <select
                        id="adminChapterSelect"
                        value={selectedChapterId}
                        onChange={(e) => loadChapterIntoForm(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-900/80 border border-white/25 text-white focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-semibold"
                      >
                        {portalData.english.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.chapterLabel || c.tag} — {c.title}{c.hidden ? ' (Hidden)' : ''}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="cardLabelInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    {activeTab === 'maths' ? 'Unit No / Label' : 'Chapter No / Label'}
                  </label>
                  <input
                    id="cardLabelInput"
                    type="text"
                    value={cardLabel}
                    onChange={(e) => setCardLabel(e.target.value)}
                    placeholder={activeTab === 'maths' ? 'e.g., Unit 1' : 'e.g., Chapter 1'}
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cardTitleInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    {activeTab === 'maths' ? 'Unit Topic Title' : 'Chapter Title'}
                  </label>
                  <input
                    id="cardTitleInput"
                    type="text"
                    value={cardTitle}
                    onChange={(e) => setCardTitle(e.target.value)}
                    placeholder="Enter topic title"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm"
                  />
                </div>

                {(activeTab === 'maths' || activeTab === 'english') && (
                  <div className="space-y-3 pt-2 border-t border-white/15">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-cyan-200 block">
                          {activeTab === 'maths' ? 'Unit / Intro PDF Upload' : 'Chapter PDF Upload'}
                        </span>
                        <span className="text-[11px] text-white/65">
                          Upload a PDF file (or page images). Opening this opens ONLY the PDF — nothing extra written on the side.
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isProcessingUnitPhotos}
                          onClick={() => mathsFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/35 text-cyan-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Photo / PDF</span>
                        </button>
                        {unitPhotos.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              latestUnitPhotosRef.current = [];
                              setUnitPhotos([]);
                              persistPhotoListImmediately(
                                activeTab === 'english' ? 'english' : 'maths',
                                [],
                                undefined,
                                'Removed all PDF photos & saved.'
                              );
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove All</span>
                          </button>
                        )}
                        <span className="text-xs font-bold text-cyan-200 tabular-nums">
                          {unitPhotos.length} {unitPhotos.length === 1 ? 'Page' : 'Pages'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="unitPdfNameInput"
                        className="block text-[11px] font-bold uppercase tracking-wider text-amber-200 mb-1"
                      >
                        PDF Name (Editable)
                      </label>
                      <input
                        id="unitPdfNameInput"
                        type="text"
                        value={unitPdfName}
                        onChange={(e) => setUnitPdfName(e.target.value)}
                        placeholder="Edit PDF name (shown in viewer)..."
                        className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-cyan-300 text-xs sm:text-sm font-semibold"
                      />
                    </div>

                    <input
                      ref={mathsFileInputRef}
                      id="mathsUnitPhotoInput"
                      type="file"
                      accept=".pdf,application/pdf,image/*"
                      multiple
                      disabled={isProcessingUnitPhotos}
                      onChange={handleMathsPhotoFilesChange}
                      className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-cyan-300 file:text-slate-950 text-xs sm:text-sm cursor-pointer disabled:opacity-60"
                    />

                    {isProcessingUnitPhotos && (
                      <p className="text-xs font-semibold text-cyan-200">
                        {pdfUploadProgress || 'Preparing PDF pages...'}
                      </p>
                    )}

                    {unitPhotoError && (
                      <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3 py-2 rounded-xl">
                        {unitPhotoError}
                      </div>
                    )}

                    {unitPhotos.length > 0 && (
                      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                        {unitPhotos.map((photo, idx) => (
                          <div
                            key={photo.id}
                            className="rounded-2xl bg-slate-950/45 border border-white/15 p-2.5 flex flex-wrap items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {photo.imageData ? (
                                <img
                                  src={photo.imageData}
                                  alt={`Page ${idx + 1}`}
                                  className="w-12 h-16 rounded-lg object-contain border border-white/15 shrink-0 bg-white p-0.5"
                                />
                              ) : (
                                <div className="w-12 h-16 rounded-lg bg-white/10 border border-white/15 shrink-0 animate-pulse" />
                              )}
                              <span className="text-xs font-bold text-cyan-200 tabular-nums">
                                Page {idx + 1} of {unitPhotos.length}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveMathsPhoto(idx, -1)}
                                aria-label={`Move Page ${idx + 1} up`}
                                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === unitPhotos.length - 1}
                                onClick={() => handleMoveMathsPhoto(idx, 1)}
                                aria-label={`Move Page ${idx + 1} down`}
                                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isProcessingUnitPhotos}
                                onClick={() =>
                                  openSlotPhotoPicker('maths-english', idx, 'replace')
                                }
                                title="Remove this photo & replace with another photo in its place"
                                className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Replace</span>
                              </button>
                              <button
                                type="button"
                                disabled={isProcessingUnitPhotos}
                                onClick={() =>
                                  openSlotPhotoPicker('maths-english', idx, 'insert-after')
                                }
                                title="Add new photo after this page"
                                className="px-2 py-1 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/35 text-cyan-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextPhotos = unitPhotos.filter((p) => p.id !== photo.id);
                                  latestUnitPhotosRef.current = nextPhotos;
                                  setUnitPhotos(nextPhotos);
                                  persistPhotoListImmediately(
                                    activeTab === 'english' ? 'english' : 'maths',
                                    nextPhotos,
                                    undefined,
                                    `Removed Page ${idx + 1} & saved.`
                                  );
                                }}
                                className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeTab === 'maths' && (
                    <div>
                      <label
                        htmlFor="cardCategoryInput"
                        className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                      >
                        Category (Optional)
                      </label>
                      <input
                        id="cardCategoryInput"
                        type="text"
                        value={cardCategory}
                        onChange={(e) => setCardCategory(e.target.value)}
                        placeholder="e.g., Algebra"
                        className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm"
                      />
                    </div>
                  )}
                  <div>
                    <label
                      htmlFor="cardTagInput"
                      className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                    >
                      Badge Label (Optional)
                    </label>
                    <input
                      id="cardTagInput"
                      type="text"
                      value={cardTag}
                      onChange={(e) => setCardTag(e.target.value)}
                      placeholder="e.g., Core"
                      className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cardSummaryInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    Short Box Summary (Optional)
                  </label>
                  <textarea
                    id="cardSummaryInput"
                    rows={2}
                    value={cardSummary}
                    onChange={(e) => setCardSummary(e.target.value)}
                    placeholder="Optional short summary..."
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cardNotesInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    {activeTab === 'maths' ? 'Detailed Unit Notes (Optional)' : 'Chapter Notes (Optional)'}
                  </label>
                  <textarea
                    id="cardNotesInput"
                    rows={2}
                    value={cardNotes}
                    onChange={(e) => setCardNotes(e.target.value)}
                    placeholder="Optional text notes..."
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm"
                  />
                </div>

                {activeTab === 'maths' ? (
                  <div className="space-y-4 pt-2 border-t border-white/15">
                    {/* Solution PDF & Photo Upload */}
                    <div className="space-y-3 rounded-2xl bg-slate-950/35 border border-amber-300/25 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-amber-200 block">
                            Solution PDF &amp; Photo Upload
                          </span>
                          <span className="text-[11px] text-white/65">
                            Upload Solution PDF or photos for this unit. Students open these directly inside Solution.
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isProcessingSolutionPhotos}
                            onClick={() => mathsSolutionFileInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Photo / PDF</span>
                          </button>
                          {unitSolutionPhotos.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                latestUnitSolutionPhotosRef.current = [];
                                setUnitSolutionPhotos([]);
                                persistPhotoListImmediately(
                                  'maths-solution',
                                  [],
                                  undefined,
                                  'Removed all Solution PDF photos & saved.'
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove All</span>
                            </button>
                          )}
                          <span className="text-xs font-bold text-amber-200 tabular-nums">
                            {unitSolutionPhotos.length}{' '}
                            {unitSolutionPhotos.length === 1 ? 'Page' : 'Pages'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="unitSolutionPdfNameInput"
                          className="block text-[11px] font-bold uppercase tracking-wider text-amber-200 mb-1"
                        >
                          Solution PDF Name (Editable)
                        </label>
                        <input
                          id="unitSolutionPdfNameInput"
                          type="text"
                          value={unitSolutionPdfName}
                          onChange={(e) => setUnitSolutionPdfName(e.target.value)}
                          placeholder="Edit Solution PDF name (shown in viewer)..."
                          className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-xs sm:text-sm font-semibold"
                        />
                      </div>

                      <input
                        ref={mathsSolutionFileInputRef}
                        id="mathsSolutionPhotoInput"
                        type="file"
                        accept=".pdf,application/pdf,image/*"
                        multiple
                        disabled={isProcessingSolutionPhotos}
                        onChange={handleMathsSolutionPhotoFilesChange}
                        className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-amber-300 file:text-slate-950 text-xs sm:text-sm cursor-pointer disabled:opacity-60"
                      />

                      {isProcessingSolutionPhotos && (
                        <p className="text-xs font-semibold text-amber-200">
                          {solutionPdfProgress || 'Preparing Solution PDF pages...'}
                        </p>
                      )}

                      {unitSolutionPhotoError && (
                        <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3 py-2 rounded-xl">
                          {unitSolutionPhotoError}
                        </div>
                      )}

                      {unitSolutionPhotos.length > 0 && (
                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                          {unitSolutionPhotos.map((photo, idx) => (
                            <div
                              key={photo.id}
                              className="rounded-2xl bg-slate-950/55 border border-white/15 p-2.5 flex flex-wrap items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {photo.imageData ? (
                                  <img
                                    src={photo.imageData}
                                    alt={`Solution Page ${idx + 1}`}
                                    className="w-12 h-16 rounded-lg object-contain border border-white/15 shrink-0 bg-white p-0.5"
                                  />
                                ) : (
                                  <div className="w-12 h-16 rounded-lg bg-white/10 border border-white/15 shrink-0 animate-pulse" />
                                )}
                                <span className="text-xs font-bold text-amber-200 tabular-nums">
                                  Page {idx + 1} of {unitSolutionPhotos.length}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveMathsSolutionPhoto(idx, -1)}
                                  aria-label={`Move Solution Page ${idx + 1} up`}
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === unitSolutionPhotos.length - 1}
                                  onClick={() => handleMoveMathsSolutionPhoto(idx, 1)}
                                  aria-label={`Move Solution Page ${idx + 1} down`}
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isProcessingSolutionPhotos}
                                  onClick={() =>
                                    openSlotPhotoPicker('maths-solution', idx, 'replace')
                                  }
                                  title="Remove this photo & replace with another photo in its place"
                                  className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>Replace</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isProcessingSolutionPhotos}
                                  onClick={() =>
                                    openSlotPhotoPicker('maths-solution', idx, 'insert-after')
                                  }
                                  title="Add new photo after this page"
                                  className="px-2 py-1 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/35 text-cyan-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextPhotos = unitSolutionPhotos.filter(
                                      (p) => p.id !== photo.id
                                    );
                                    latestUnitSolutionPhotosRef.current = nextPhotos;
                                    setUnitSolutionPhotos(nextPhotos);
                                    persistPhotoListImmediately(
                                      'maths-solution',
                                      nextPhotos,
                                      undefined,
                                      `Removed Solution Page ${idx + 1} & saved.`
                                    );
                                  }}
                                  className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Solution Q&A */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-200">
                          Solution Q&amp;A (Optional)
                        </span>
                        <button
                          type="button"
                          onClick={() => setFioRows([...fioRows, { question: '', answer: '' }])}
                          className="px-3 py-1.5 rounded-xl bg-amber-300/20 hover:bg-amber-300/30 border border-amber-300/35 text-amber-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Question</span>
                        </button>
                      </div>
                      <div className="space-y-3">
                        {fioRows.map((row, idx) => (
                          <div
                            key={idx}
                            className="rounded-2xl bg-slate-950/45 border border-white/15 p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                                Question &amp; Answer
                              </span>
                              <button
                                type="button"
                                onClick={() => setFioRows(fioRows.filter((_, i) => i !== idx))}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                            <input
                              type="text"
                              value={row.question}
                              onChange={(e) => {
                                const next = [...fioRows];
                                next[idx] = { ...next[idx], question: e.target.value };
                                setFioRows(next);
                              }}
                              placeholder="Enter question..."
                              className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-xs sm:text-sm"
                            />
                            <input
                              type="text"
                              value={row.answer}
                              onChange={(e) => {
                                const next = [...fioRows];
                                next[idx] = { ...next[idx], answer: e.target.value };
                                setFioRows(next);
                              }}
                              placeholder="Enter answer..."
                              className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-xs sm:text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 pt-2 border-t border-white/15">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-200">
                          Word Meanings
                        </span>
                        <button
                          type="button"
                          onClick={() => setWordRows([...wordRows, { word: '', meaning: '' }])}
                          className="px-3 py-1.5 rounded-xl bg-amber-300/20 hover:bg-amber-300/30 border border-amber-300/35 text-amber-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Word</span>
                        </button>
                      </div>
                      <div className="space-y-3">
                        {wordRows.map((row, idx) => (
                          <div
                            key={idx}
                            className="rounded-2xl bg-slate-950/45 border border-white/15 p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                                Word & Meaning
                              </span>
                              <button
                                type="button"
                                onClick={() => setWordRows(wordRows.filter((_, i) => i !== idx))}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                            <input
                              type="text"
                              value={row.word}
                              onChange={(e) => {
                                const next = [...wordRows];
                                next[idx] = { ...next[idx], word: e.target.value };
                                setWordRows(next);
                              }}
                              placeholder="Enter word..."
                              className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-xs sm:text-sm"
                            />
                            <input
                              type="text"
                              value={row.meaning}
                              onChange={(e) => {
                                const next = [...wordRows];
                                next[idx] = { ...next[idx], meaning: e.target.value };
                                setWordRows(next);
                              }}
                              placeholder="Enter meaning..."
                              className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-xs sm:text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-white/15">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-cyan-200">
                          Chapter Phrases
                        </span>
                        <button
                          type="button"
                          onClick={() => setPhraseRows([...phraseRows, { phrase: '', meaning: '' }])}
                          className="px-3 py-1.5 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Phrase</span>
                        </button>
                      </div>
                      <div className="space-y-3">
                        {phraseRows.map((row, idx) => (
                          <div
                            key={idx}
                            className="rounded-2xl bg-slate-950/45 border border-white/15 p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                                Phrase & Meaning
                              </span>
                              <button
                                type="button"
                                onClick={() => setPhraseRows(phraseRows.filter((_, i) => i !== idx))}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                            <input
                              type="text"
                              value={row.phrase}
                              onChange={(e) => {
                                const next = [...phraseRows];
                                next[idx] = { ...next[idx], phrase: e.target.value };
                                setPhraseRows(next);
                              }}
                              placeholder="Enter phrase..."
                              className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-xs sm:text-sm"
                            />
                            <input
                              type="text"
                              value={row.meaning}
                              onChange={(e) => {
                                const next = [...phraseRows];
                                next[idx] = { ...next[idx], meaning: e.target.value };
                                setPhraseRows(next);
                              }}
                              placeholder="Enter phrase meaning..."
                              className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-xs sm:text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {formError && (
                  <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3.5 py-2.5 rounded-xl">
                    {formError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-amber-300 via-pink-500 to-indigo-500 text-white font-bold text-sm shadow-lg hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{activeTab === 'maths' ? 'Save Unit Changes' : 'Save Chapter Changes'}</span>
                  </button>
                  {activeTab === 'maths' &&
                    selectedUnitId &&
                    selectedUnitId !== 'maths-intro' &&
                    portalData.maths.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMathsUnit(selectedUnitId)}
                        className="py-3 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-100 font-bold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove Unit</span>
                      </button>
                    )}
                  {activeTab === 'english' && selectedChapterId && (
                    <button
                      type="button"
                      onClick={() => handleDeleteEnglishChapter(selectedChapterId)}
                      className="py-3 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-100 font-bold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Remove Chapter</span>
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Adab Chapter Editor & PDF Page Upload Form */}
            {activeTab === 'adab' && (
              <form onSubmit={handleSaveAdabChapter} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="adminAdabChapterSelect"
                      className="block text-xs font-semibold uppercase tracking-wider text-white/85"
                    >
                      Select Adab Chapter
                    </label>
                    <button
                      type="button"
                      onClick={handleAddAdabChapter}
                      className="px-3 py-1 rounded-xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/35 text-emerald-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Chapter</span>
                    </button>
                  </div>

                  {portalData.adabChapters.length === 0 ? (
                    <div className="rounded-xl bg-slate-950/45 border border-white/15 p-3 text-xs text-white/75 flex items-center justify-between gap-2">
                      <span>No Adab chapters yet. Click Add Chapter to create Chapter 1.</span>
                    </div>
                  ) : (
                    <select
                      id="adminAdabChapterSelect"
                      value={selectedAdabChapterId}
                      onChange={(e) => loadAdabChapterIntoForm(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900/80 border border-white/25 text-white focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                    >
                      {portalData.adabChapters.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.chapterLabel || `Chapter ${ch.chapterNumber}`}
                          {ch.title && ch.title !== ch.chapterLabel ? ` — ${ch.title}` : ''}
                          {ch.hidden ? ' (Hidden)' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {selectedAdabChapterId && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="adabChapterNumberInput"
                          className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                        >
                          Chapter Number (എത്രാമത്തെ)
                        </label>
                        <input
                          id="adabChapterNumberInput"
                          type="number"
                          min={1}
                          value={adabChapterNumber}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAdabChapterNumber(val);
                            const parsed = parseInt(val, 10);
                            if (Number.isFinite(parsed) && parsed >= 1) {
                              if (!adabChapterLabel.trim() || /^chapter\s+\d+$/i.test(adabChapterLabel.trim())) {
                                setAdabChapterLabel(`Chapter ${parsed}`);
                              }
                              if (!adabChapterTitle.trim() || /^chapter\s+\d+$/i.test(adabChapterTitle.trim())) {
                                setAdabChapterTitle(`Chapter ${parsed}`);
                              }
                            }
                          }}
                          className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold tabular-nums"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adabChapterLabelInput"
                          className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                        >
                          Chapter Label
                        </label>
                        <input
                          id="adabChapterLabelInput"
                          type="text"
                          value={adabChapterLabel}
                          onChange={(e) => setAdabChapterLabel(e.target.value)}
                          placeholder="e.g., Chapter 1"
                          className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="adabChapterTitleInput"
                        className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                      >
                        Chapter Title
                      </label>
                      <input
                        id="adabChapterTitleInput"
                        type="text"
                        value={adabChapterTitle}
                        onChange={(e) => setAdabChapterTitle(e.target.value)}
                        placeholder="e.g., Chapter 1"
                        className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="adabChapterSummaryInput"
                        className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                      >
                        Short Description (Optional)
                      </label>
                      <input
                        id="adabChapterSummaryInput"
                        type="text"
                        value={adabChapterSummary}
                        onChange={(e) => setAdabChapterSummary(e.target.value)}
                        placeholder="e.g., Pages 1 - 12"
                        className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
                      />
                    </div>

                    <div className="space-y-3 pt-2 border-t border-white/15">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-200 block">
                            Chapter PDF Upload
                          </span>
                          <span className="text-[11px] text-white/65">
                            Upload a PDF file (or page images); students view only the PDF full screen.
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isProcessingAdabPhotos}
                            onClick={() => adabFileInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-emerald-400/20 hover:bg-emerald-400/35 text-emerald-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Photo / PDF</span>
                          </button>
                          {adabChapterPhotos.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                latestAdabPhotosRef.current = [];
                                setAdabChapterPhotos([]);
                                persistPhotoListImmediately(
                                  'adab',
                                  [],
                                  undefined,
                                  'Removed all PDF photos & saved.'
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove All</span>
                            </button>
                          )}
                          <span className="text-xs font-bold text-emerald-200 tabular-nums">
                            {adabChapterPhotos.length}{' '}
                            {adabChapterPhotos.length === 1 ? 'Page' : 'Pages'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="adabPdfNameInput"
                          className="block text-[11px] font-bold uppercase tracking-wider text-amber-200 mb-1"
                        >
                          PDF Name (Editable)
                        </label>
                        <input
                          id="adabPdfNameInput"
                          type="text"
                          value={adabPdfName}
                          onChange={(e) => setAdabPdfName(e.target.value)}
                          placeholder="Edit PDF name (shown in viewer)..."
                          className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-xs sm:text-sm font-semibold"
                        />
                      </div>

                      <input
                        ref={adabFileInputRef}
                        id="adabChapterPhotoInput"
                        type="file"
                        accept=".pdf,application/pdf,image/*"
                        multiple
                        disabled={isProcessingAdabPhotos}
                        onChange={handleAdabChapterPhotoFilesChange}
                        className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-300 file:text-slate-950 text-xs sm:text-sm cursor-pointer disabled:opacity-60"
                      />

                      {isProcessingAdabPhotos && (
                        <p className="text-xs font-semibold text-emerald-200">
                          {adabPdfProgress || 'Preparing chapter pages...'}
                        </p>
                      )}

                      {adabChapterPhotos.length > 0 && (
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {adabChapterPhotos.map((page, idx) => (
                            <div
                              key={page.id}
                              className="rounded-2xl bg-slate-950/45 border border-white/15 p-2.5 flex flex-wrap items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {page.imageData ? (
                                  <img
                                    src={page.imageData}
                                    alt={`Page ${idx + 1}`}
                                    className="w-12 h-16 rounded-lg object-contain border border-white/15 shrink-0 bg-white p-0.5"
                                  />
                                ) : (
                                  <div className="w-12 h-16 rounded-lg bg-white/10 border border-white/15 shrink-0 animate-pulse" />
                                )}
                                <span className="text-xs font-bold text-emerald-200 tabular-nums">
                                  Page {idx + 1} of {adabChapterPhotos.length}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveAdabChapterPhoto(idx, -1)}
                                  aria-label={`Move Page ${idx + 1} up`}
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === adabChapterPhotos.length - 1}
                                  onClick={() => handleMoveAdabChapterPhoto(idx, 1)}
                                  aria-label={`Move Page ${idx + 1} down`}
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isProcessingAdabPhotos}
                                  onClick={() => openSlotPhotoPicker('adab', idx, 'replace')}
                                  title="Remove this photo & replace with another photo in its place"
                                  className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>Replace</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isProcessingAdabPhotos}
                                  onClick={() => openSlotPhotoPicker('adab', idx, 'insert-after')}
                                  title="Add new photo after this page"
                                  className="px-2 py-1 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/35 text-cyan-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextPhotos = adabChapterPhotos.filter(
                                      (p) => p.id !== page.id
                                    );
                                    latestAdabPhotosRef.current = nextPhotos;
                                    setAdabChapterPhotos(nextPhotos);
                                    persistPhotoListImmediately(
                                      'adab',
                                      nextPhotos,
                                      undefined,
                                      `Removed Page ${idx + 1} & saved.`
                                    );
                                  }}
                                  className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {adabFormError && (
                      <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3.5 py-2.5 rounded-xl">
                        {adabFormError}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 text-slate-950 font-bold text-sm shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>Save Chapter</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAdabChapter(selectedAdabChapterId)}
                        className="py-3 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-100 font-bold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove Chapter</span>
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            {/* Custom Subjects Form */}
            {activeTab === 'subjects' && (
              <form onSubmit={handleAddCustomSubject} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="newSubjectNameInput"
                      className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                    >
                      New Subject Name
                    </label>
                    <input
                      id="newSubjectNameInput"
                      type="text"
                      value={newSubjectName}
                      onChange={(e) => setNewSubjectName(e.target.value)}
                      placeholder="e.g., Science"
                      className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="newSubjectChaptersInput"
                      className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                    >
                      Chapters
                    </label>
                    <input
                      id="newSubjectChaptersInput"
                      type="number"
                      min={1}
                      max={20}
                      value={newSubjectChapterCount}
                      onChange={(e) => setNewSubjectChapterCount(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                    />
                  </div>
                </div>

                {subjectFormError && (
                  <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3.5 py-2.5 rounded-xl">
                    {subjectFormError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 text-slate-950 font-bold text-sm shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Add Subject</span>
                </button>

                {selectedCustomSubj && (
                  <div className="space-y-3 pt-4 border-t border-white/15">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                        {selectedCustomSubj.name} Chapters
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleAddSectionToCustomSubject}
                          className="px-3 py-1.5 rounded-xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/35 text-emerald-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Chapter</span>
                        </button>
                        {selectedSectionId && (
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteSectionFromCustomSubject(
                                selectedCustomSubj.id,
                                selectedSectionId
                              )
                            }
                            className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Chapter</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedCustomSubj.sections.length === 0 ? (
                      <div className="rounded-xl bg-slate-950/45 border border-white/15 p-3 text-xs text-white/75">
                        No chapters in {selectedCustomSubj.name}. Click Add Chapter to create one.
                      </div>
                    ) : (
                      <>
                        <div>
                          <label
                            htmlFor="customSubjectItemSelect"
                            className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                          >
                            Select Chapter Box
                          </label>
                          <select
                            id="customSubjectItemSelect"
                            value={selectedSectionId}
                            onChange={(e) => loadSectionIntoForm(selectedCustomSubj, e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-900/80 border border-white/25 text-white focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                          >
                            {selectedCustomSubj.sections.map((sec, idx) => (
                              <option key={sec.id} value={sec.id}>
                                {sec.label || `Chapter ${idx + 1}`} — {sec.title}{sec.hidden ? ' (Hidden)' : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="customItemLabelInput"
                            className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                          >
                            Chapter No / Label
                          </label>
                          <input
                            id="customItemLabelInput"
                            type="text"
                            value={customItemLabel}
                            onChange={(e) => setCustomItemLabel(e.target.value)}
                            placeholder="e.g., Chapter 1"
                            className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="customItemTitleInput"
                            className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                          >
                            Chapter Title
                          </label>
                          <input
                            id="customItemTitleInput"
                            type="text"
                            value={customItemTitle}
                            onChange={(e) => setCustomItemTitle(e.target.value)}
                            placeholder="Chapter title..."
                            className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
                          />
                        </div>

                        <div className="space-y-3 pt-2 border-t border-white/15">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-xs font-bold uppercase tracking-wider text-fuchsia-200 block">
                                Chapter PDF Upload
                              </span>
                              <span className="text-[11px] text-white/65">
                                Upload a PDF file (or page images). Opening this chapter shows ONLY the PDF.
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={isProcessingCustomPhotos}
                                onClick={() => customFileInputRef.current?.click()}
                                className="px-2.5 py-1 rounded-lg bg-fuchsia-400/20 hover:bg-fuchsia-400/35 text-fuchsia-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add Photo / PDF</span>
                              </button>
                              {customItemPhotos.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    latestCustomPhotosRef.current = [];
                                    setCustomItemPhotos([]);
                                    persistPhotoListImmediately(
                                      'custom',
                                      [],
                                      undefined,
                                      'Removed all PDF photos & saved.'
                                    );
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove All</span>
                                </button>
                              )}
                              <span className="text-xs font-bold text-fuchsia-200 tabular-nums">
                                {customItemPhotos.length}{' '}
                                {customItemPhotos.length === 1 ? 'Page' : 'Pages'}
                              </span>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="customPdfNameInput"
                              className="block text-[11px] font-bold uppercase tracking-wider text-amber-200 mb-1"
                            >
                              PDF Name (Editable)
                            </label>
                            <input
                              id="customPdfNameInput"
                              type="text"
                              value={customItemPdfName}
                              onChange={(e) => setCustomItemPdfName(e.target.value)}
                              placeholder="Edit PDF name (shown in viewer)..."
                              className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-fuchsia-300 text-xs sm:text-sm font-semibold"
                            />
                          </div>

                          <input
                            ref={customFileInputRef}
                            id="customChapterPdfInput"
                            type="file"
                            accept=".pdf,application/pdf,image/*"
                            multiple
                            disabled={isProcessingCustomPhotos}
                            onChange={handleCustomPhotoFilesChange}
                            className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-fuchsia-300 file:text-slate-950 text-xs sm:text-sm cursor-pointer disabled:opacity-60"
                          />

                          {isProcessingCustomPhotos && (
                            <p className="text-xs font-semibold text-fuchsia-200">
                              {customPdfProgress || 'Converting PDF pages...'}
                            </p>
                          )}

                          {customPhotoError && (
                            <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3 py-2 rounded-xl">
                              {customPhotoError}
                            </div>
                          )}

                          {customItemPhotos.length > 0 && (
                            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                              {customItemPhotos.map((page, idx) => (
                                <div
                                  key={page.id}
                                  className="rounded-2xl bg-slate-950/45 border border-white/15 p-2.5 flex flex-wrap items-center justify-between gap-2.5"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    {page.imageData ? (
                                      <img
                                        src={page.imageData}
                                        alt={`Page ${idx + 1}`}
                                        className="w-12 h-16 rounded-lg object-contain border border-white/15 shrink-0 bg-white p-0.5"
                                      />
                                    ) : (
                                      <div className="w-12 h-16 rounded-lg bg-white/10 border border-white/15 shrink-0 animate-pulse" />
                                    )}
                                    <span className="text-xs font-bold text-fuchsia-200 tabular-nums">
                                      Page {idx + 1} of {customItemPhotos.length}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleMoveCustomPhoto(idx, -1)}
                                      aria-label={`Move Page ${idx + 1} up`}
                                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === customItemPhotos.length - 1}
                                      onClick={() => handleMoveCustomPhoto(idx, 1)}
                                      aria-label={`Move Page ${idx + 1} down`}
                                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isProcessingCustomPhotos}
                                      onClick={() => openSlotPhotoPicker('custom', idx, 'replace')}
                                      title="Remove this photo & replace with another photo in its place"
                                      className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      <span>Replace</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isProcessingCustomPhotos}
                                      onClick={() => openSlotPhotoPicker('custom', idx, 'insert-after')}
                                      title="Add new photo after this page"
                                      className="px-2 py-1 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/35 text-cyan-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextPhotos = customItemPhotos.filter(
                                          (p) => p.id !== page.id
                                        );
                                        latestCustomPhotosRef.current = nextPhotos;
                                        setCustomItemPhotos(nextPhotos);
                                        persistPhotoListImmediately(
                                          'custom',
                                          nextPhotos,
                                          undefined,
                                          `Removed Page ${idx + 1} & saved.`
                                        );
                                      }}
                                      className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Remove</span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="customItemSummaryInput"
                            className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                          >
                            Short Box Summary (Optional)
                          </label>
                          <textarea
                            id="customItemSummaryInput"
                            rows={2}
                            value={customItemSummary}
                            onChange={(e) => setCustomItemSummary(e.target.value)}
                            placeholder="Optional short summary..."
                            className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="customItemNotesInput"
                            className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                          >
                            Chapter Notes (Optional)
                          </label>
                          <textarea
                            id="customItemNotesInput"
                            rows={2}
                            value={customItemNotes}
                            onChange={(e) => setCustomItemNotes(e.target.value)}
                            placeholder="Optional text notes..."
                            className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleSaveCustomSection}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Save className="w-4 h-4" />
                            <span>Save Chapter</span>
                          </button>
                          {selectedSectionId && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteSectionFromCustomSubject(
                                  selectedCustomSubj.id,
                                  selectedSectionId
                                )
                              }
                              className="py-2.5 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-100 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                              <span>Remove Chapter</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </form>
            )}

            {/* Admission No Form */}
            {activeTab === 'admission' && (
              <form onSubmit={handleAddAdmissionNo} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="admissionNoInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    Admission No
                  </label>
                  <input
                    id="admissionNoInput"
                    type="text"
                    value={admissionNoInput}
                    onChange={(e) => setAdmissionNoInput(e.target.value)}
                    placeholder="e.g., ADM-101"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admissionPasswordInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    Admission Password
                  </label>
                  <div className="relative">
                    <input
                      id="admissionPasswordInput"
                      type={showAdmissionPassInput ? 'text' : 'password'}
                      value={admissionPasswordInput}
                      onChange={(e) => setAdmissionPasswordInput(e.target.value)}
                      placeholder="Set password for this Admission No"
                      className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdmissionPassInput((prev) => !prev)}
                      aria-label={showAdmissionPassInput ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center cursor-pointer"
                    >
                      {showAdmissionPassInput ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="studentNameInput"
                      className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                    >
                      Student Name (Optional)
                    </label>
                    <input
                      id="studentNameInput"
                      type="text"
                      value={studentNameInput}
                      onChange={(e) => setStudentNameInput(e.target.value)}
                      placeholder="e.g., Wafd"
                      className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="studentClassInput"
                      className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                    >
                      Class / Batch (Optional)
                    </label>
                    <input
                      id="studentClassInput"
                      type="text"
                      value={studentClassInput}
                      onChange={(e) => setStudentClassInput(e.target.value)}
                      placeholder="e.g., Wafd Batch"
                      className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="studentPhoneInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    Phone / Contact (Optional)
                  </label>
                  <input
                    id="studentPhoneInput"
                    type="text"
                    value={studentPhoneInput}
                    onChange={(e) => setStudentPhoneInput(e.target.value)}
                    placeholder="Optional phone number"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
                  />
                </div>

                {admissionFormError && (
                  <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3.5 py-2.5 rounded-xl">
                    {admissionFormError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 text-slate-950 font-bold text-sm shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Admission No &amp; Password</span>
                </button>
              </form>
            )}

            {/* Kusruthi Scoreboard (Left Column) */}
            {activeTab === 'kusruthi' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-white/75 leading-relaxed flex-1">
                    Total MIND YOU LOGIC marks earned by each Admission No. Every question is asked to only one student.
                  </p>
                  {portalData.admissionNumbers.some((a) => (a.kusruthiMarks || 0) > 0) && (
                    <button
                      type="button"
                      onClick={handleClearAllKusruthiMarks}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Marks</span>
                    </button>
                  )}
                </div>
                {portalData.admissionNumbers.length === 0 ? (
                  <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-5 text-center text-sm text-white/75">
                    No Admission Numbers registered yet.
                  </div>
                ) : (
                  [...portalData.admissionNumbers]
                    .sort((a, b) => {
                      const markDiff = (b.kusruthiMarks || 0) - (a.kusruthiMarks || 0);
                      if (markDiff !== 0) return markDiff;
                      return compareAdmissionNumbers(a.admissionNo, b.admissionNo);
                    })
                    .map((item, idx) => {
                      const answeredCount = portalData.kusruthiQuestions.filter(
                        (q) =>
                          q.assignedToAdmissionNo.trim().toLowerCase() ===
                            item.admissionNo.trim().toLowerCase() && q.status !== 'active'
                      ).length;
                      return (
                        <div
                          key={item.admissionNo}
                          className="rounded-2xl bg-slate-950/45 border border-white/15 p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-white/10 text-white/80">
                                #{idx + 1}
                              </span>
                              <span className="font-display font-extrabold text-sm text-emerald-200">
                                {item.admissionNo}
                              </span>
                              <span className="text-xs font-semibold text-white truncate">
                                {item.studentName || 'Student'}
                              </span>
                            </div>
                            <span className="text-[11px] text-white/65 block mt-1">
                              Answered: {answeredCount}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-3 py-1 rounded-full bg-amber-300/20 border border-amber-300/35 text-amber-200 text-xs font-extrabold">
                              {item.kusruthiMarks || 0} Marks
                            </span>
                            {(item.kusruthiMarks || 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => handleResetStudentKusruthiMark(item.admissionNo)}
                                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-rose-500/30 text-white/80 hover:text-rose-100 text-[11px] font-bold cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            )}

            {/* Admin Message Form */}
            {activeTab === 'message' && (
              <form onSubmit={handleSendMessage} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-white/85">
                    Send To
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMessageAudience('all');
                        setMessageFormError('');
                      }}
                      className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm border transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        messageAudience === 'all'
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-md'
                          : 'bg-white/10 text-white/80 border-white/20 hover:bg-white/15'
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>To All</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMessageAudience('own');
                        setMessageFormError('');
                      }}
                      className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm border transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        messageAudience === 'own'
                          ? 'bg-amber-300 text-slate-950 border-amber-200 shadow-md'
                          : 'bg-white/10 text-white/80 border-white/20 hover:bg-white/15'
                      }`}
                    >
                      <User className="w-4 h-4" />
                      <span>Your Own</span>
                    </button>
                  </div>
                </div>

                {messageAudience === 'own' && (
                  <div className="rounded-2xl bg-amber-400/10 border border-amber-300/30 p-3.5 space-y-2.5">
                    <label
                      htmlFor="adminMessageTargetAdNoInput"
                      className="block text-xs font-semibold uppercase tracking-wider text-amber-200"
                    >
                      Target Admission No
                    </label>
                    <input
                      id="adminMessageTargetAdNoInput"
                      type="text"
                      value={messageTargetAdNo}
                      onChange={(e) => setMessageTargetAdNo(e.target.value)}
                      placeholder="Enter Admission No (e.g., 1088)"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-950/60 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-semibold"
                    />
                    {portalData.admissionNumbers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {portalData.admissionNumbers.map((item) => (
                          <button
                            key={item.admissionNo}
                            type="button"
                            onClick={() => setMessageTargetAdNo(item.admissionNo)}
                            className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                              messageTargetAdNo.trim().toLowerCase() ===
                              item.admissionNo.toLowerCase()
                                ? 'bg-amber-300 text-slate-950 border-amber-200'
                                : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
                            }`}
                          >
                            {item.admissionNo}
                            {item.studentName ? ` (${item.studentName})` : ''}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="adminMessageTitleInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    Title (Optional)
                  </label>
                  <input
                    id="adminMessageTitleInput"
                    type="text"
                    value={messageTitleInput}
                    onChange={(e) => setMessageTitleInput(e.target.value)}
                    placeholder="e.g., Exam Update"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="adminMessageBodyInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    Message
                  </label>
                  <textarea
                    id="adminMessageBodyInput"
                    rows={4}
                    value={messageBodyInput}
                    onChange={(e) => setMessageBodyInput(e.target.value)}
                    placeholder="Write message to show in the corner box..."
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm"
                  />
                </div>

                {messageFormError && (
                  <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3.5 py-2.5 rounded-xl">
                    {messageFormError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 text-slate-950 font-bold text-sm shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {messageAudience === 'own'
                      ? `Send to ${messageTargetAdNo.trim() || 'Admission No'}`
                      : 'Send to All'}
                  </span>
                </button>
              </form>
            )}

            {/* Admin Password Form */}
            {activeTab === 'password' && (
              <form onSubmit={handleUpdatePassword} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="newAdminPasswordInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    New Admin Password
                  </label>
                  <input
                    id="newAdminPasswordInput"
                    type="password"
                    autoComplete="new-password"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    placeholder="Enter new admin password"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirmAdminPasswordInput"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1.5"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="confirmAdminPasswordInput"
                    type="password"
                    autoComplete="new-password"
                    value={confirmAdminPassword}
                    onChange={(e) => setConfirmAdminPassword(e.target.value)}
                    placeholder="Confirm new admin password"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-semibold"
                  />
                </div>

                {passwordFormError && (
                  <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3.5 py-2.5 rounded-xl">
                    {passwordFormError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-amber-300 via-pink-500 to-indigo-500 text-white font-bold text-sm shadow-lg hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Key className="w-4 h-4" />
                  <span>Update Admin Password</span>
                </button>
              </form>
            )}
          </div>

          {/* Right Column: Subject Visibility & Live Items List */}
          <div className="lg:col-span-7 glass-card rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold">
                  {activeTab === 'maths' && 'Maths Portal Units'}
                  {activeTab === 'english' && 'English Portal Chapters'}
                  {activeTab === 'adab' && 'Adab Chapters (PDF)'}
                  {activeTab === 'subjects' && 'Custom Subjects'}
                  {activeTab === 'admission' && 'Registered Admission Numbers'}
                  {activeTab === 'kusruthi' && 'MIND YOU LOGIC Log (1 Per Person)'}
                  {activeTab === 'message' && 'Sent Messages'}
                  {activeTab === 'password' && 'Admin Access Key'}
                </h3>
                <p className="text-xs text-white/75 mt-0.5">
                  {activeTab === 'maths' &&
                    'Select any unit to load and edit its notes, Solution PDFs, and Solution Q&A.'}
                  {activeTab === 'english' &&
                    'Select any chapter to load and edit its notes, Word Meanings, and Phrases.'}
                  {activeTab === 'adab' &&
                    'Add or remove chapters, edit chapter numbers, and upload chapter pages viewed like a full-screen PDF.'}
                  {activeTab === 'subjects' && 'Select a subject to edit its sections or remove it.'}
                  {activeTab === 'admission' &&
                    'Students with these Admission Nos can log in and choose subjects.'}
                  {activeTab === 'kusruthi' &&
                    'Each MIND YOU LOGIC question is assigned to only one Admission No.'}
                  {activeTab === 'message' &&
                    'Shown in the corner Message box and full-screen message view.'}
                  {activeTab === 'password' &&
                    'Used on the lock screen to open the Admin Control Panel.'}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/15 text-white shrink-0">
                {activeTab === 'maths' &&
                  `${portalData.maths.length} ${portalData.maths.length === 1 ? 'Unit' : 'Units'}`}
                {activeTab === 'english' &&
                  `${portalData.english.length} ${
                    portalData.english.length === 1 ? 'Chapter' : 'Chapters'
                  }`}
                {activeTab === 'adab' &&
                  `${portalData.adabChapters.length} ${
                    portalData.adabChapters.length === 1 ? 'Chapter' : 'Chapters'
                  }`}
                {activeTab === 'subjects' &&
                  `${portalData.customSubjects.length} ${
                    portalData.customSubjects.length === 1 ? 'Subject' : 'Subjects'
                  }`}
                {activeTab === 'admission' &&
                  `${portalData.admissionNumbers.length} ${
                    portalData.admissionNumbers.length === 1 ? 'Admission No' : 'Admission Nos'
                  }`}
                {activeTab === 'kusruthi' &&
                  `${portalData.kusruthiQuestions.length} ${
                    portalData.kusruthiQuestions.length === 1 ? 'Question' : 'Questions'
                  }`}
                {activeTab === 'message' &&
                  `${portalData.messages.length} ${
                    portalData.messages.length === 1 ? 'Message' : 'Messages'
                  }`}
                {activeTab === 'password' && 'Active'}
              </span>
            </div>

            {/* Subject Visibility Controls */}
            <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                  Subject Visibility (Hide / Show)
                </span>
                <span className="text-[11px] text-white/65">
                  Hidden subjects &amp; chapters are hidden from everyone (no gaps)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibilityRows.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-white truncate block">
                        {row.label}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          row.hidden ? 'text-rose-300' : 'text-emerald-300'
                        }`}
                      >
                        {row.hidden ? 'Hidden' : 'Visible'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSubjectHiddenState(row.key, true)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          row.hidden
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/10 hover:bg-rose-500/30 text-rose-200'
                        }`}
                      >
                        Hide
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubjectHiddenState(row.key, false)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          !row.hidden
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-white/10 hover:bg-emerald-400/30 text-emerald-200'
                        }`}
                      >
                        Show
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Active Tab Items List */}
            <div className="space-y-3">
              {activeTab === 'maths' &&
                portalData.maths.map((unit, idx) => (
                  <div
                    key={unit.id}
                    className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-cyan-400/20 text-cyan-200">
                          {unit.unitLabel || `Unit ${idx + 1}`}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            unit.hidden
                              ? 'bg-rose-500/25 text-rose-200'
                              : 'bg-emerald-400/20 text-emerald-200'
                          }`}
                        >
                          {unit.hidden ? 'Hidden' : 'Visible'}
                        </span>
                        <span className="text-xs text-white/65">
                          {unit.category} · {unit.figureItOutQuestions.length}{' '}
                          {unit.figureItOutQuestions.length === 1 ? 'Question' : 'Questions'}
                          {(unit.photos?.length || 0) > 0
                            ? ` · ${unit.photos!.length} ${unit.photos!.length === 1 ? 'PDF Page' : 'PDF Pages'}`
                            : ''}
                          {(unit.solutionPhotos?.length || 0) > 0
                            ? ` · ${unit.solutionPhotos!.length} Solution ${unit.solutionPhotos!.length === 1 ? 'Page' : 'Pages'}`
                            : ''}
                          {unit.pdfName ? ` · PDF: ${unit.pdfName}` : ''}
                        </span>
                      </div>
                      <h4 className="font-display font-bold text-base text-white truncate">
                        {unit.title}
                      </h4>
                      {unit.summary && (
                        <p className="text-xs text-white/75 line-clamp-1">{unit.summary}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start sm:self-center">
                      <button
                        type="button"
                        onClick={() => setMathsUnitHiddenState(unit.id, true)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          unit.hidden
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/10 hover:bg-rose-500/30 text-rose-200'
                        }`}
                      >
                        Hide
                      </button>
                      <button
                        type="button"
                        onClick={() => setMathsUnitHiddenState(unit.id, false)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          !unit.hidden
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-white/10 hover:bg-emerald-400/30 text-emerald-200'
                        }`}
                      >
                        Show
                      </button>
                      <button
                        type="button"
                        onClick={() => loadUnitIntoForm(unit.id)}
                        className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pen className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      {unit.id !== 'maths-intro' && portalData.maths.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMathsUnit(unit.id)}
                          className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-rose-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}

              {activeTab === 'english' &&
                (portalData.english.length === 0 ? (
                  <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-6 text-center text-sm text-white/75">
                    No English chapters yet. Click &ldquo;Add Chapter&rdquo; on the left to create one.
                  </div>
                ) : portalData.english.map((ch, idx) => (
                  <div
                    key={ch.id}
                    className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-amber-300/20 text-amber-200">
                          {ch.chapterLabel || `Chapter ${idx + 1}`}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ch.hidden
                              ? 'bg-rose-500/25 text-rose-200'
                              : 'bg-emerald-400/20 text-emerald-200'
                          }`}
                        >
                          {ch.hidden ? 'Hidden' : 'Visible'}
                        </span>
                        <span className="text-xs text-white/65">
                          {(ch.photos?.length || 0) > 0
                            ? `${ch.photos!.length} ${ch.photos!.length === 1 ? 'PDF Page' : 'PDF Pages'}`
                            : `${ch.wordMeanings.length} ${ch.wordMeanings.length === 1 ? 'Word' : 'Words'} • ${ch.phrases?.length || 0} ${(ch.phrases?.length || 0) === 1 ? 'Phrase' : 'Phrases'}`}
                          {ch.pdfName ? ` · PDF: ${ch.pdfName}` : ''}
                        </span>
                      </div>
                      <h4 className="font-display font-bold text-base text-white truncate">
                        {ch.title}
                      </h4>
                      {ch.summary && (
                        <p className="text-xs text-white/75 line-clamp-1">{ch.summary}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start sm:self-center">
                      <button
                        type="button"
                        onClick={() => setEnglishChapterHiddenState(ch.id, true)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          ch.hidden
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/10 hover:bg-rose-500/30 text-rose-200'
                        }`}
                      >
                        Hide
                      </button>
                      <button
                        type="button"
                        onClick={() => setEnglishChapterHiddenState(ch.id, false)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          !ch.hidden
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-white/10 hover:bg-emerald-400/30 text-emerald-200'
                        }`}
                      >
                        Show
                      </button>
                      <button
                        type="button"
                        onClick={() => loadChapterIntoForm(ch.id)}
                        className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pen className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEnglishChapter(ch.id)}
                        className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-rose-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                )))}

              {activeTab === 'adab' &&
                (portalData.adabChapters.length === 0 ? (
                  <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-6 text-center text-sm text-white/75">
                    No Adab chapters added yet. Click &ldquo;Add Chapter&rdquo; on the left to create one.
                  </div>
                ) : (
                  portalData.adabChapters.map((ch, idx) => (
                    <div
                      key={ch.id}
                      className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-emerald-300/20 text-emerald-200 tabular-nums">
                            {ch.chapterLabel || `Chapter ${ch.chapterNumber}`}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ch.hidden
                                ? 'bg-rose-500/25 text-rose-200'
                                : 'bg-emerald-400/20 text-emerald-200'
                            }`}
                          >
                            {ch.hidden ? 'Hidden' : 'Visible'}
                          </span>
                          <span className="text-xs text-white/65 tabular-nums">
                            {ch.photos.length} {ch.photos.length === 1 ? 'Page' : 'Pages'}
                            {ch.pdfName ? ` · PDF: ${ch.pdfName}` : ''}
                          </span>
                        </div>
                        <h4 className="font-display font-bold text-base text-white truncate">
                          {ch.title}
                        </h4>
                        {ch.summary && (
                          <p className="text-xs text-white/75 line-clamp-1">{ch.summary}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start sm:self-center">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveAdabChapter(idx, -1)}
                          aria-label={`Move ${ch.chapterLabel} up`}
                          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === portalData.adabChapters.length - 1}
                          onClick={() => handleMoveAdabChapter(idx, 1)}
                          aria-label={`Move ${ch.chapterLabel} down`}
                          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setAdabChapterHiddenState(ch.id, true)}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            ch.hidden
                              ? 'bg-rose-500 text-white'
                              : 'bg-white/10 hover:bg-rose-500/30 text-rose-200'
                          }`}
                        >
                          Hide
                        </button>
                        <button
                          type="button"
                          onClick={() => setAdabChapterHiddenState(ch.id, false)}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            !ch.hidden
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-white/10 hover:bg-emerald-400/30 text-emerald-200'
                          }`}
                        >
                          Show
                        </button>
                        <button
                          type="button"
                          onClick={() => loadAdabChapterIntoForm(ch.id)}
                          className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pen className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAdabChapter(ch.id)}
                          className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-rose-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))
                ))}

              {activeTab === 'subjects' &&
                (portalData.customSubjects.length === 0 ? (
                  <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-6 text-center text-sm text-white/75">
                    No custom subjects added yet.
                  </div>
                ) : (
                  portalData.customSubjects.map((subj) => (
                    <div
                      key={subj.id}
                      className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-emerald-300/20 text-emerald-200">
                            {subj.sections.length}{' '}
                            {subj.sections.length === 1 ? 'Chapter' : 'Chapters'}
                          </span>
                          <h4 className="font-display font-bold text-base text-white truncate">
                            {subj.name}
                          </h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (isSubjectHidden(subj.id)) {
                                showToast('This subject is hidden. Click Show first to open it.');
                                return;
                              }
                              onOpenSubject(subj.id);
                            }}
                            className="px-3 py-2 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 text-xs font-bold text-cyan-200 transition-colors cursor-pointer"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => syncCustomSubjectEditor(subj.id)}
                            className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pen className="w-3.5 h-3.5" />
                            <span>Chapters</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomSubject(subj.id)}
                            className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-rose-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>

                      {subj.sections.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10">
                          {subj.sections.map((sec, sIdx) => (
                            <div
                              key={sec.id}
                              className="flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCustomSubjectId(subj.id);
                                  loadSectionIntoForm(subj, sec.id);
                                }}
                                className="min-w-0 text-left flex-1 cursor-pointer"
                              >
                                <span className="text-xs font-bold text-white truncate block hover:text-emerald-200 transition-colors">
                                  {sec.label || `Chapter ${sIdx + 1}`}
                                  {sec.title ? ` — ${sec.title}` : ''}
                                </span>
                                <span className="text-[10px] font-semibold flex flex-wrap items-center gap-1.5">
                                  <span className={sec.hidden ? 'text-rose-300' : 'text-emerald-300'}>
                                    {sec.hidden ? 'Hidden' : 'Visible'}
                                  </span>
                                  {(sec.photos?.length || 0) > 0 && (
                                    <span className="text-cyan-200 tabular-nums">
                                      · {sec.photos!.length} {sec.photos!.length === 1 ? 'PDF Page' : 'PDF Pages'}
                                    </span>
                                  )}
                                  {sec.pdfName && (
                                    <span className="text-amber-200 truncate">
                                      · PDF: {sec.pdfName}
                                    </span>
                                  )}
                                </span>
                              </button>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setCustomSectionHiddenState(subj.id, sec.id, true)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                                    sec.hidden
                                      ? 'bg-rose-500 text-white'
                                      : 'bg-white/10 hover:bg-rose-500/30 text-rose-200'
                                  }`}
                                >
                                  Hide
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCustomSectionHiddenState(subj.id, sec.id, false)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                                    !sec.hidden
                                      ? 'bg-emerald-400 text-slate-950'
                                      : 'bg-white/10 hover:bg-emerald-400/30 text-emerald-200'
                                  }`}
                                >
                                  Show
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSectionFromCustomSubject(subj.id, sec.id)}
                                  title={`Remove ${sec.label || `Chapter ${sIdx + 1}`}`}
                                  className="px-2 py-1 rounded-lg text-[10px] font-bold bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                ))}

              {activeTab === 'admission' && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-amber-400/10 border border-amber-300/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-100">
                      <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>
                        Passwords can only be viewed in Database after entering your Admin Password.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChangeTab('database')}
                      className="px-3 py-1.5 rounded-xl bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>Open Database</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-950/35 border border-white/15 px-3.5 py-2.5">
                    <span className="text-xs text-white/75">
                      Student profile &amp; password updates are saved here automatically.
                    </span>
                    <button
                      type="button"
                      onClick={handleSyncLatestAccounts}
                      disabled={isSyncingLatest}
                      className="px-3 py-1.5 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLatest ? 'animate-spin' : ''}`} />
                      <span>{isSyncingLatest ? 'Syncing...' : 'Sync Latest'}</span>
                    </button>
                  </div>

                  {portalData.admissionNumbers.length === 0 ? (
                    <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-6 text-center text-sm text-white/75">
                      No Admission Numbers registered yet.
                    </div>
                  ) : (
                    portalData.admissionNumbers.map((item) => {
                      const isEditingPass = editingAdNo === item.admissionNo;
                      const isEditingProfile = editingProfileAdNo === item.admissionNo;
                      return (
                        <div
                          key={item.admissionNo}
                          className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 shrink-0 overflow-hidden shadow">
                                {item.profilePhoto ? (
                                  <img
                                    src={item.profilePhoto}
                                    alt={item.studentName || item.admissionNo}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <User className="w-5 h-5" />
                                )}
                              </div>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-display font-extrabold text-base text-emerald-200">
                                    {item.admissionNo}
                                  </span>
                                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-400/20 text-cyan-200 border border-cyan-300/30">
                                    MIND YOU LOGIC Marks: {item.kusruthiMarks || 0}
                                  </span>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                      item.allowMessage
                                        ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30'
                                        : 'bg-white/10 text-white/65 border border-white/15'
                                    }`}
                                  >
                                    {item.allowMessage ? 'Msg to Admin: Allowed' : 'Msg to Admin: Blocked'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
                                  <span className="font-bold">
                                    {item.studentName || 'Student'}
                                  </span>
                                  {item.className && (
                                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold text-cyan-200">
                                      {item.className}
                                    </span>
                                  )}
                                  {item.phone && (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-white/75">
                                      <Phone className="w-3 h-3 text-emerald-300" />
                                      <span>{item.phone}</span>
                                    </span>
                                  )}
                                </div>
                                {item.bio && (
                                  <p className="text-xs text-white/70 line-clamp-2">{item.bio}</p>
                                )}
                                {(item.profileUpdatedAt || item.passwordUpdatedAt) && (
                                  <div className="flex flex-wrap gap-2 text-[10px] text-white/55">
                                    {item.profileUpdatedAt && (
                                      <span>Profile saved: {item.profileUpdatedAt}</span>
                                    )}
                                    {item.passwordUpdatedAt && (
                                      <span>Password saved: {item.passwordUpdatedAt}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                              <div className="flex items-center gap-1 rounded-xl bg-white/5 border border-white/15 p-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStudentMessageAllow(item.admissionNo, true)}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                                    item.allowMessage
                                      ? 'bg-emerald-400 text-slate-950 shadow-sm'
                                      : 'bg-white/10 hover:bg-emerald-400/25 text-emerald-200'
                                  }`}
                                >
                                  Allow
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleStudentMessageAllow(item.admissionNo, false)}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                                    !item.allowMessage
                                      ? 'bg-rose-400 text-slate-950 shadow-sm'
                                      : 'bg-white/10 hover:bg-rose-400/25 text-rose-200'
                                  }`}
                                >
                                  Block
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingProfile) {
                                    setEditingProfileAdNo(null);
                                  } else {
                                    setEditingProfileAdNo(item.admissionNo);
                                    setEditingProfileName(item.studentName || '');
                                    setEditingProfileClass(item.className || '');
                                    setEditingProfilePhone(item.phone || '');
                                    setEditingProfileBio(item.bio || '');
                                  }
                                }}
                                className="px-3 py-2 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 text-cyan-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <UserPen className="w-3.5 h-3.5" />
                                <span>Edit Profile</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingPass) {
                                    setEditingAdNo(null);
                                    setEditingAdPass('');
                                  } else {
                                    setEditingAdNo(item.admissionNo);
                                    setEditingAdPass('');
                                  }
                                }}
                                className="px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/30 text-amber-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <Key className="w-3.5 h-3.5" />
                                <span>Set New Pass</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveAdmissionNo(item.admissionNo)}
                                className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-rose-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>

                          {isEditingPass && (
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                              <input
                                type="text"
                                value={editingAdPass}
                                onChange={(e) => setEditingAdPass(e.target.value)}
                                placeholder="New password"
                                className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/25 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
                              />
                              <button
                                type="button"
                                onClick={() => handleUpdateAdmissionPassword(item.admissionNo)}
                                className="px-3 py-1.5 rounded-xl bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                              >
                                Save Password
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAdNo(null);
                                  setEditingAdPass('');
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white/15 text-white text-xs font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}

                          {isEditingProfile && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-white/10">
                              <input
                                type="text"
                                value={editingProfileName}
                                onChange={(e) => setEditingProfileName(e.target.value)}
                                placeholder="Student Name"
                                className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/25 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300"
                              />
                              <input
                                type="text"
                                value={editingProfileClass}
                                onChange={(e) => setEditingProfileClass(e.target.value)}
                                placeholder="Class / Batch"
                                className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/25 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300"
                              />
                              <input
                                type="text"
                                value={editingProfilePhone}
                                onChange={(e) => setEditingProfilePhone(e.target.value)}
                                placeholder="Phone / Contact"
                                className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/25 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300"
                              />
                              <input
                                type="text"
                                value={editingProfileBio}
                                onChange={(e) => setEditingProfileBio(e.target.value)}
                                placeholder="About / Bio"
                                className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/25 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300"
                              />
                              <div className="sm:col-span-2 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateAdmissionProfile(item.admissionNo)}
                                  className="px-3.5 py-1.5 rounded-xl bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer"
                                >
                                  Save Profile
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingProfileAdNo(null)}
                                  className="px-3.5 py-1.5 rounded-xl bg-white/15 text-white text-xs font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {activeTab === 'kusruthi' && (
                <div className="space-y-3">
                  {portalData.kusruthiQuestions.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                      <span className="text-xs font-semibold text-white/75">
                        Showing {portalData.kusruthiQuestions.length}{' '}
                        {portalData.kusruthiQuestions.length === 1 ? 'question' : 'questions'}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearAllKusruthiQuestions}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/35 text-rose-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear Questions</span>
                      </button>
                    </div>
                  )}
                  {portalData.kusruthiQuestions.length === 0 ? (
                    <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-8 text-center space-y-2">
                      <Brain className="w-8 h-8 text-amber-300 mx-auto" />
                      <p className="text-sm font-bold text-white">
                        No MIND YOU LOGIC Questions Asked Yet
                      </p>
                      <p className="text-xs text-white/70">
                        When students open OUT OF SYLLABUS &rarr; MIND YOU LOGIC, each unique Malayalam question and answer appears here.
                      </p>
                    </div>
                  ) : (
                    portalData.kusruthiQuestions.map((kq) => {
                      const studentRec = portalData.admissionNumbers.find(
                        (a) =>
                          a.admissionNo.trim().toLowerCase() ===
                          kq.assignedToAdmissionNo.trim().toLowerCase()
                      );
                      return (
                        <div
                          key={kq.id}
                          className="rounded-2xl bg-slate-950/45 border border-white/15 p-4 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-400/20 text-emerald-200">
                                Ad. No: {kq.assignedToAdmissionNo}
                                {studentRec?.studentName ? ` (${studentRec.studentName})` : ''}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                                  kq.status === 'correct'
                                    ? 'bg-amber-300/20 text-amber-200'
                                    : kq.status === 'wrong'
                                      ? 'bg-rose-400/20 text-rose-200'
                                      : 'bg-cyan-400/20 text-cyan-200'
                                }`}
                              >
                                {kq.status === 'correct'
                                  ? '+1 Mark (Correct)'
                                  : kq.status === 'wrong'
                                    ? 'Wrong'
                                    : 'Pending Answer'}
                              </span>
                            </div>
                            <span className="text-[11px] text-white/55">
                              {kq.answeredAt || kq.createdAt}
                            </span>
                          </div>
                          <p className="font-display font-bold text-sm sm:text-base text-white">
                            {kq.question}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1 border-t border-white/10">
                            <div>
                              <span className="text-white/55">Student Answer: </span>
                              <span className="font-semibold text-white">
                                {kq.submittedAnswer || 'Not answered yet'}
                              </span>
                            </div>
                            <div>
                              <span className="text-amber-200/80">Correct Answer: </span>
                              <span className="font-bold text-amber-200">
                                {kq.expectedAnswer}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {activeTab === 'message' && (
                <div className="space-y-5">
                  {/* Student Messaging Permission Control */}
                  <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-extrabold text-emerald-200">
                          Allow Students to Message Admin
                        </h4>
                        <p className="text-xs text-white/70">
                          Only allowed Admission Numbers can send messages to Admin.
                        </p>
                      </div>
                      {portalData.admissionNumbers.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSetAllStudentMessageAllow(true)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/30 text-emerald-200 text-xs font-bold cursor-pointer"
                          >
                            Allow All
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetAllStudentMessageAllow(false)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/30 text-rose-200 text-xs font-bold cursor-pointer"
                          >
                            Block All
                          </button>
                        </div>
                      )}
                    </div>
                    {portalData.admissionNumbers.length === 0 ? (
                      <p className="text-xs text-white/65">
                        Add Admission Numbers in the Admission No tab first.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {portalData.admissionNumbers.map((item) => (
                          <div
                            key={item.admissionNo}
                            className="rounded-xl bg-white/5 border border-white/15 px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-display font-bold text-xs text-white block truncate">
                                {item.admissionNo}
                                {item.studentName ? ` (${item.studentName})` : ''}
                              </span>
                              <span
                                className={`text-[10px] font-bold ${
                                  item.allowMessage ? 'text-emerald-300' : 'text-white/55'
                                }`}
                              >
                                {item.allowMessage ? 'Allowed' : 'Blocked'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleStudentMessageAllow(item.admissionNo, true)
                                }
                                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                                  item.allowMessage
                                    ? 'bg-emerald-400 text-slate-950'
                                    : 'bg-white/10 hover:bg-emerald-400/25 text-emerald-200'
                                }`}
                              >
                                Allow
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleStudentMessageAllow(item.admissionNo, false)
                                }
                                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                                  !item.allowMessage
                                    ? 'bg-rose-400 text-slate-950'
                                    : 'bg-white/10 hover:bg-rose-400/25 text-rose-200'
                                }`}
                              >
                                Block
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Student Messages Sent to Admin */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                        Student Messages (To Admin)
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-200">
                        {portalData.studentMessages.length}
                      </span>
                    </div>
                    {portalData.studentMessages.length === 0 ? (
                      <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-5 text-center text-xs text-white/75">
                        No messages received from students yet.
                      </div>
                    ) : (
                      portalData.studentMessages.map((sm) => (
                        <div
                          key={sm.id}
                          className="rounded-2xl bg-slate-950/40 border border-emerald-300/25 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                                From: {sm.admissionNo}
                                {sm.studentName ? ` (${sm.studentName})` : ''}
                              </span>
                              <span className="font-display font-bold text-sm text-white truncate">
                                {sm.title}
                              </span>
                              <span className="text-[11px] text-white/60">{sm.time}</span>
                            </div>
                            <p className="text-xs sm:text-sm text-white/90 whitespace-pre-line">
                              {sm.body}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleReplyToStudent(sm.admissionNo)}
                              className="px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/30 text-amber-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Reply</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudentMessage(sm.id)}
                              className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-rose-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Admin Sent Messages */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                        Admin Sent Messages
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-300/20 text-amber-200">
                        {portalData.messages.length}
                      </span>
                    </div>
                    {portalData.messages.length === 0 ? (
                      <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-5 text-center text-xs text-white/75">
                        No messages sent by Admin yet.
                      </div>
                    ) : (
                      portalData.messages.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display font-bold text-sm text-amber-200 truncate">
                                {m.title}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                  m.audience === 'own'
                                    ? 'bg-amber-300/20 text-amber-200 border border-amber-300/30'
                                    : 'bg-cyan-400/20 text-cyan-200 border border-cyan-300/30'
                                }`}
                              >
                                {m.audience === 'own'
                                  ? `Your Own: ${m.targetAdmissionNo}`
                                  : 'To All'}
                              </span>
                              <span className="text-[11px] text-white/60">{m.time}</span>
                            </div>
                            <p className="text-xs sm:text-sm text-white/90 whitespace-pre-line">
                              {m.body}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(m.id)}
                            className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-rose-200 text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'password' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-300 via-pink-500 to-cyan-400 flex items-center justify-center text-slate-950 shadow-lg shrink-0 overflow-hidden">
                        {portalData.adminProfile?.profilePhoto ? (
                          <img
                            src={portalData.adminProfile.profilePhoto}
                            alt={portalData.adminProfile.displayName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ShieldCheck className="w-6 h-6" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                          Saved Admin Profile
                        </span>
                        <h4 className="font-display text-base font-extrabold text-white truncate">
                          {portalData.adminProfile?.displayName || 'Admin'}
                        </h4>
                        <p className="text-xs text-white/75 truncate">
                          {portalData.adminProfile?.roleTitle || 'Administrator'}
                          {portalData.adminProfile?.phone
                            ? ` · ${portalData.adminProfile.phone}`
                            : ''}
                        </p>
                        {portalData.adminProfile?.bio && (
                          <p className="text-xs text-white/65 line-clamp-1 mt-0.5">
                            {portalData.adminProfile.bio}
                          </p>
                        )}
                      </div>
                    </div>
                    {onOpenMyProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenMyProfile('profile')}
                        className="px-4 py-2 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <UserPen className="w-3.5 h-3.5" />
                        <span>Edit Admin Profile</span>
                      </button>
                    )}
                  </div>

                  <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-5 space-y-4">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-200">
                        Admin Login
                      </span>
                      <p className="font-display text-base font-extrabold text-white">
                        Password Only (leave Admission No blank)
                      </p>
                      {portalData.adminProfile?.passwordUpdatedAt && (
                        <p className="text-[11px] text-white/60 mt-1">
                          Last password update: {portalData.adminProfile.passwordUpdatedAt}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-200 block">
                        Current Admin Key
                      </span>
                      <div className="rounded-2xl bg-amber-400/10 border border-amber-300/30 p-4 space-y-2.5">
                        <p className="font-display text-lg font-extrabold text-white/60 tracking-widest">
                          ••••••••
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <span className="text-xs font-semibold text-amber-100 flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            <span>
                              Passwords can only be viewed in Database after entering your Admin Password.
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onChangeTab('database')}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          >
                            <Database className="w-3.5 h-3.5" />
                            <span>Open Database</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Corner Mini Message Box in Admin Panel */}
      <button
        type="button"
        onClick={() => {
          setMessageFormError('');
          setShowSideMessageCenter(true);
        }}
        className="fixed bottom-4 right-4 z-30 max-w-xs w-[calc(100%-2rem)] sm:w-80 text-left glass-panel rounded-2xl p-3.5 shadow-2xl border border-amber-300/35 hover:bg-slate-900/85 transition-all cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
            <span>Message Center</span>
          </span>
          <div className="flex items-center gap-1">
            {portalData.studentMessages.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-200">
                In: {portalData.studentMessages.length}
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-300/20 text-amber-200">
              {portalData.messages.length}
            </span>
          </div>
        </div>
        {portalData.studentMessages.length > 0 ? (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-white truncate flex-1">
                {portalData.studentMessages[0].title}
              </p>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-emerald-400/25 text-emerald-200">
                From {portalData.studentMessages[0].admissionNo}
              </span>
            </div>
            <p className="text-xs text-white/80 line-clamp-2">
              {portalData.studentMessages[0].body}
            </p>
          </div>
        ) : portalData.messages.length === 0 ? (
          <p className="text-xs text-white/80">Tap to message or allow students.</p>
        ) : (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-white truncate flex-1">
                {portalData.messages[0].title}
              </p>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                  portalData.messages[0].audience === 'own'
                    ? 'bg-amber-300/25 text-amber-200'
                    : 'bg-cyan-400/20 text-cyan-200'
                }`}
              >
                {portalData.messages[0].audience === 'own'
                  ? portalData.messages[0].targetAdmissionNo
                  : 'All'}
              </span>
            </div>
            <p className="text-xs text-white/80 line-clamp-2">{portalData.messages[0].body}</p>
          </div>
        )}
      </button>

      {/* Side Message Center Drawer */}
      {showSideMessageCenter && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm">
          <div
            className="flex-1"
            onClick={() => setShowSideMessageCenter(false)}
            aria-hidden="true"
          />
          <aside className="w-full max-w-md h-full min-h-screen glass-panel border-l border-white/25 p-5 sm:p-6 overflow-y-auto flex flex-col gap-5 shadow-2xl animate-fade-up">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/15">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-300 to-pink-500 flex items-center justify-center text-slate-950 shadow-md">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                    Admin Notice
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-white">
                    Message Center
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSideMessageCenter(false)}
                aria-label="Close Message Center"
                className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendMessage} className="space-y-3.5" noValidate>
              <div className="space-y-1.5">
                <span className="block text-xs font-bold uppercase tracking-wider text-white/85">
                  Send To
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMessageAudience('all');
                      setMessageFormError('');
                    }}
                    className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      messageAudience === 'all'
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-md'
                        : 'bg-white/10 text-white/85 border-white/20 hover:bg-white/15'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>To All</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMessageAudience('own');
                      setMessageFormError('');
                    }}
                    className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      messageAudience === 'own'
                        ? 'bg-amber-300 text-slate-950 border-amber-200 shadow-md'
                        : 'bg-white/10 text-white/85 border-white/20 hover:bg-white/15'
                    }`}
                  >
                    <User className="w-4 h-4" />
                    <span>Your Own</span>
                  </button>
                </div>
              </div>

              {messageAudience === 'own' && (
                <div className="rounded-2xl bg-amber-400/10 border border-amber-300/30 p-3 space-y-2">
                  <label
                    htmlFor="sideMsgTargetAdNoInput"
                    className="block text-[11px] font-bold uppercase tracking-wider text-amber-200"
                  >
                    Enter Admission No
                  </label>
                  <input
                    id="sideMsgTargetAdNoInput"
                    type="text"
                    value={messageTargetAdNo}
                    onChange={(e) => setMessageTargetAdNo(e.target.value)}
                    placeholder="e.g., 1088"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950/60 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-semibold"
                  />
                  {portalData.admissionNumbers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {portalData.admissionNumbers.map((item) => (
                        <button
                          key={item.admissionNo}
                          type="button"
                          onClick={() => setMessageTargetAdNo(item.admissionNo)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                            messageTargetAdNo.trim().toLowerCase() ===
                            item.admissionNo.toLowerCase()
                              ? 'bg-amber-300 text-slate-950 border-amber-200'
                              : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
                          }`}
                        >
                          {item.admissionNo}
                          {item.studentName ? ` (${item.studentName})` : ''}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="sideMsgTitleInput"
                  className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1"
                >
                  Title (Optional)
                </label>
                <input
                  id="sideMsgTitleInput"
                  type="text"
                  value={messageTitleInput}
                  onChange={(e) => setMessageTitleInput(e.target.value)}
                  placeholder="e.g., Exam Update"
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-semibold"
                />
              </div>

              <div>
                <label
                  htmlFor="sideMsgBodyInput"
                  className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1"
                >
                  Message
                </label>
                <textarea
                  id="sideMsgBodyInput"
                  rows={3}
                  value={messageBodyInput}
                  onChange={(e) => setMessageBodyInput(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm"
                />
              </div>

              {messageFormError && (
                <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3 py-2 rounded-xl">
                  {messageFormError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 text-slate-950 font-bold text-sm shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {messageAudience === 'own'
                    ? `Send to ${messageTargetAdNo.trim() || 'Admission No'}`
                    : 'Send to All'}
                </span>
              </button>
            </form>

            {/* Allow Students to Message Admin */}
            <div className="pt-3 border-t border-white/15 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                  Allow Student Msg (Admin Only)
                </span>
                {portalData.admissionNumbers.length > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSetAllStudentMessageAllow(true)}
                      className="px-2 py-0.5 rounded bg-emerald-400/20 hover:bg-emerald-400/30 text-emerald-200 text-[10px] font-bold cursor-pointer"
                    >
                      Allow All
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetAllStudentMessageAllow(false)}
                      className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-[10px] font-bold cursor-pointer"
                    >
                      Block All
                    </button>
                  </div>
                )}
              </div>
              {portalData.admissionNumbers.length === 0 ? (
                <p className="text-xs text-white/65">No Admission Numbers added yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {portalData.admissionNumbers.map((item) => (
                    <div
                      key={item.admissionNo}
                      className="rounded-xl bg-slate-950/45 border border-white/15 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-white block truncate">
                          {item.admissionNo}
                          {item.studentName ? ` (${item.studentName})` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleStudentMessageAllow(item.admissionNo, true)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                            item.allowMessage
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-white/10 hover:bg-emerald-400/25 text-emerald-200'
                          }`}
                        >
                          Allow
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStudentMessageAllow(item.admissionNo, false)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                            !item.allowMessage
                              ? 'bg-rose-400 text-slate-950'
                              : 'bg-white/10 hover:bg-rose-400/25 text-rose-200'
                          }`}
                        >
                          Block
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Incoming Student Messages (To Admin) */}
            <div className="pt-3 border-t border-white/15 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                  Student Messages (To Admin)
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-200">
                  {portalData.studentMessages.length}
                </span>
              </div>

              {portalData.studentMessages.length === 0 ? (
                <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-3.5 text-center text-xs text-white/75">
                  No student messages yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {portalData.studentMessages.map((sm) => (
                    <div
                      key={sm.id}
                      className="rounded-2xl bg-slate-950/45 border border-emerald-300/25 p-3 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                            {sm.admissionNo}
                            {sm.studentName ? ` (${sm.studentName})` : ''}
                          </span>
                          <span className="font-display font-bold text-xs text-white truncate">
                            {sm.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReplyToStudent(sm.admissionNo)}
                            className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 text-[10px] font-bold cursor-pointer"
                          >
                            Reply
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudentMessage(sm.id)}
                            aria-label="Delete student message"
                            className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-white/90 whitespace-pre-line">{sm.body}</p>
                      <span className="text-[10px] text-white/55 block">{sm.time}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-white/15 space-y-2.5 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-white/80">
                  Sent Messages
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/15 text-white">
                  {portalData.messages.length}
                </span>
              </div>

              {portalData.messages.length === 0 ? (
                <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-4 text-center text-xs text-white/75">
                  No messages sent yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {portalData.messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl bg-slate-950/45 border border-white/15 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="font-display font-bold text-xs sm:text-sm text-amber-200 truncate">
                            {m.title}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              m.audience === 'own'
                                ? 'bg-amber-300/20 text-amber-200 border border-amber-300/30'
                                : 'bg-cyan-400/20 text-cyan-200 border border-cyan-300/30'
                            }`}
                          >
                            {m.audience === 'own'
                              ? `Only: ${m.targetAdmissionNo}`
                              : 'To All'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(m.id)}
                          aria-label="Delete message"
                          className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-white/90 whitespace-pre-line">{m.body}</p>
                      <span className="text-[10px] text-white/55 block">{m.time}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
      <input
        ref={slotPhotoInputRef}
        type="file"
        accept=".pdf,application/pdf,image/*"
        multiple
        onChange={handleSlotPhotoFileChange}
        className="hidden"
      />
    </section>
  );
}
