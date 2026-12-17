import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  Calculator,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  Layers,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Send,
  SlidersVertical,
  SquareRadical,
  WifiOff,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { EnglishWithPicturesPortal } from './components/EnglishWithPicturesPortal';
import { KusruthiQuestionsPortal } from './components/KusruthiQuestionsPortal';
import { MathsPdfPhotoViewer } from './components/MathsPdfPhotoViewer';
import { MiniCalculator } from './components/MiniCalculator';
import {
  AccountProfileFormPayload,
  ProfileAccountModal,
} from './components/ProfileAccountModal';
import { ProfileCornerMenu } from './components/ProfileCornerMenu';
import {
  CHAPTER_BOX_THEMES,
  DEFAULT_DATA,
  DEFAULT_SITE_CUSTOMIZATION,
  UNIT_BOX_THEMES,
  normalizePortalData,
  normalizeSiteCustomization,
} from './data/portalStorage';
import { syncPortalDataToCloudVault } from './services/cloudVault';
import {
  cacheChapterMedia,
  cacheOfflineSession,
  cachePublicTheme,
  getCachedChapterMedia,
  getCachedPublicTheme,
  updateCachedPortalData,
  verifyOfflineLogin,
} from './utils/offlineCache';
import {
  ActiveScreen,
  AdminTab,
  AdmissionRecord,
  MathsUnitPhoto,
  PortalData,
  SiteCustomization,
} from './types/portal';

function mergePhotoListsPreservingCache(
  incoming: MathsUnitPhoto[] | undefined,
  existing: MathsUnitPhoto[] | undefined
): MathsUnitPhoto[] {
  const existingMap = new Map<string, string>();
  (existing || []).forEach((p) => {
    if (p.imageData) existingMap.set(p.id, p.imageData);
  });
  return (incoming || []).map((p) => ({
    ...p,
    imageData: p.imageData || existingMap.get(p.id) || '',
  }));
}

function mergeHydratedPortalData(prev: PortalData, incomingRaw: unknown): PortalData {
  const incoming = normalizePortalData(incomingRaw);
  return {
    ...incoming,
    maths: incoming.maths.map((u) => {
      const prevUnit = prev.maths.find((x) => x.id === u.id);
      return {
        ...u,
        photos: mergePhotoListsPreservingCache(u.photos, prevUnit?.photos),
        solutionPhotos: mergePhotoListsPreservingCache(
          u.solutionPhotos,
          prevUnit?.solutionPhotos
        ),
      };
    }),
    english: incoming.english.map((c) => {
      const prevCh = prev.english.find((x) => x.id === c.id);
      return {
        ...c,
        photos: mergePhotoListsPreservingCache(c.photos, prevCh?.photos),
      };
    }),
    adabChapters: incoming.adabChapters.map((ch) => {
      const prevCh = prev.adabChapters.find((x) => x.id === ch.id);
      return {
        ...ch,
        photos: mergePhotoListsPreservingCache(ch.photos, prevCh?.photos),
      };
    }),
    customSubjects: incoming.customSubjects.map((s) => {
      const prevSubj = prev.customSubjects.find((x) => x.id === s.id);
      return {
        ...s,
        sections: s.sections.map((sec) => {
          const prevSec = prevSubj?.sections.find((x) => x.id === sec.id);
          return {
            ...sec,
            photos: mergePhotoListsPreservingCache(sec.photos, prevSec?.photos),
          };
        }),
      };
    }),
  };
}

function collectPhotoIdsFromPortalData(data: PortalData): string[] {
  const ids: string[] = [];
  const pushList = (list: MathsUnitPhoto[] | undefined) => {
    (list || []).forEach((p) => {
      if (p.id && p.imageData) {
        ids.push(p.id);
      }
    });
  };
  data.maths.forEach((u) => {
    pushList(u.photos);
    pushList(u.solutionPhotos);
  });
  data.english.forEach((c) => pushList(c.photos));
  data.adabChapters.forEach((ch) => pushList(ch.photos));
  data.customSubjects.forEach((s) => s.sections.forEach((sec) => pushList(sec.photos)));
  data.adabPhotos.forEach((p) => {
    if (p.id && p.imageData) {
      ids.push(p.id);
    }
  });
  return ids;
}

function stripSavedPhotosInList(
  list: MathsUnitPhoto[] | undefined,
  savedIds: Set<string>
): MathsUnitPhoto[] {
  return (list || []).map((p) =>
    p.id && savedIds.has(p.id) ? { ...p, imageData: '' } : p
  );
}

function stripAlreadySavedPhotoData(data: PortalData, savedIds: Set<string>): PortalData {
  if (savedIds.size === 0) return data;
  return {
    ...data,
    maths: data.maths.map((u) => ({
      ...u,
      photos: stripSavedPhotosInList(u.photos, savedIds),
      solutionPhotos: stripSavedPhotosInList(u.solutionPhotos, savedIds),
    })),
    english: data.english.map((c) => ({
      ...c,
      photos: stripSavedPhotosInList(c.photos, savedIds),
    })),
    adabChapters: data.adabChapters.map((ch) => ({
      ...ch,
      photos: stripSavedPhotosInList(ch.photos, savedIds),
    })),
    customSubjects: data.customSubjects.map((s) => ({
      ...s,
      sections: s.sections.map((sec) => ({
        ...sec,
        photos: stripSavedPhotosInList(sec.photos, savedIds),
      })),
    })),
    adabPhotos: data.adabPhotos.map((p) =>
      p.id && savedIds.has(p.id) ? { ...p, imageData: '' } : p
    ),
  };
}

export default function App() {
  const [portalData, setPortalData] = useState<PortalData>(() =>
    normalizePortalData(DEFAULT_DATA)
  );
  const [publicSiteConfig, setPublicSiteConfig] = useState<SiteCustomization>(
    DEFAULT_SITE_CUSTOMIZATION
  );
  // Always open on the Lock screen first ("first lock")
  const [screen, setScreen] = useState<ActiveScreen>('lock');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
  const [activeAdmissionSession, setActiveAdmissionSession] = useState<AdmissionRecord | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSendingStudentMsg, setIsSendingStudentMsg] = useState(false);
  const isSavingRef = useRef(false);
  const isRefreshingRef = useRef(false);
  const latestSaveSeqRef = useRef(0);
  const savedPhotoIdsRef = useRef<Set<string>>(new Set());
  const lastPortalSnapshotRef = useRef('');
  const cloudVaultSecretsRef = useRef<{
    adminKey?: string;
    passwordsByAdmission?: Record<string, string>;
  }>({});

  // Lock screen state
  const [admissionInput, setAdmissionInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  // Admin state
  const [adminTab, setAdminTab] = useState<AdminTab>('maths');
  const [saveStatus, setSaveStatus] = useState<{ text: string; isError: boolean }>({
    text: 'Saved',
    isError: false,
  });

  // Subject modals & subviews
  const [openUnitId, setOpenUnitId] = useState<string | null>(null);
  const [showFigureItOut, setShowFigureItOut] = useState(false);
  const [showSolutionQA, setShowSolutionQA] = useState(false);
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [showMiniCalc, setShowMiniCalc] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  const [openChapterId, setOpenChapterId] = useState<string | null>(null);
  const [showWordMeaning, setShowWordMeaning] = useState(false);
  const [showPhrases, setShowPhrases] = useState(false);

  const [openAdabChapterId, setOpenAdabChapterId] = useState<string | null>(null);

  const [openCustomSubjectId, setOpenCustomSubjectId] = useState<string | null>(null);
  const [openCustomSectionId, setOpenCustomSectionId] = useState<string | null>(null);
  const [loadingMediaKey, setLoadingMediaKey] = useState<string | null>(null);
  const [outOfSyllabusView, setOutOfSyllabusView] = useState<
    'hub' | 'english-course' | 'kusruthi'
  >('hub');

  const [showFullMessages, setShowFullMessages] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<'profile' | 'password' | null>(null);
  const [studentMsgTitle, setStudentMsgTitle] = useState('');
  const [studentMsgBody, setStudentMsgBody] = useState('');
  const [studentMsgError, setStudentMsgError] = useState('');
  const [studentMsgSuccess, setStudentMsgSuccess] = useState('');

  const resetModalStates = () => {
    setOpenUnitId(null);
    setShowFigureItOut(false);
    setShowSolutionQA(false);
    setRevealedAnswers({});
    setShowMiniCalc(false);
    setOpenChapterId(null);
    setShowWordMeaning(false);
    setShowPhrases(false);
    setOpenAdabChapterId(null);
    setOpenCustomSectionId(null);
    setShowFullMessages(false);
    setStudentMsgTitle('');
    setStudentMsgBody('');
    setStudentMsgError('');
    setStudentMsgSuccess('');
  };

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void getCachedPublicTheme().then((cached) => {
      if (active && cached) {
        setPublicSiteConfig(normalizeSiteCustomization(cached));
      }
    });
    fetch('/api/portal/public-theme')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json && json.siteCustomization) {
          const normalized = normalizeSiteCustomization(json.siteCustomization);
          setPublicSiteConfig(normalized);
          void cachePublicTheme(normalized);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const siteConfig =
    screen === 'lock' ? publicSiteConfig : portalData.siteCustomization || publicSiteConfig;

  useEffect(() => {
    const titleBase = (siteConfig.portalName || 'Wafd Portal').trim();
    document.title = `${titleBase} – Student & Admin Portal Access`;
    const logoHref =
      (siteConfig.loginLogoUrl || '').trim() || '/assets/aistudio/wafd_logo_aa791aab.png';
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      iconLink.href = logoHref;
    }
    const appleIconLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (appleIconLink) {
      appleIconLink.href = logoHref;
    }
    const ogImageMeta = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
    if (ogImageMeta) {
      ogImageMeta.content = logoHref;
    }
    const twitterImageMeta = document.querySelector<HTMLMetaElement>('meta[name="twitter:image"]');
    if (twitterImageMeta) {
      twitterImageMeta.content = logoHref;
    }
  }, [siteConfig.portalName, siteConfig.loginLogoUrl]);

  const recordSavedPhotoIds = useCallback((data: PortalData) => {
    collectPhotoIdsFromPortalData(data).forEach((id) => {
      savedPhotoIdsRef.current.add(id);
    });
  }, []);

  const handleLock = useCallback(() => {
    resetModalStates();
    setAccountModalTab(null);
    setOpenCustomSubjectId(null);
    setOutOfSyllabusView('hub');
    lastPortalSnapshotRef.current = '';
    savedPhotoIdsRef.current.clear();
    cloudVaultSecretsRef.current = {};
    setAuthToken(null);
    setIsAdminSession(false);
    setActiveAdmissionSession(null);
    setPortalData(normalizePortalData(DEFAULT_DATA));
    setAdmissionInput('');
    setPasswordInput('');
    setShowPassword(false);
    setLoginError('');
    setScreen('lock');
  }, []);

  const refreshFromServer = useCallback(async () => {
    if (
      !authToken ||
      authToken === 'offline-session' ||
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      screen === 'lock' ||
      isSavingRef.current ||
      isRefreshingRef.current
    ) {
      return;
    }
    isRefreshingRef.current = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('/api/portal/state', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        signal: controller.signal,
      });
      if (res.status === 401) {
        handleLock();
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.portalData && !isSavingRef.current) {
        const snapshot = JSON.stringify(data.portalData);
        if (snapshot !== lastPortalSnapshotRef.current) {
          lastPortalSnapshotRef.current = snapshot;
          const nextNormalized = normalizePortalData(data.portalData);
          recordSavedPhotoIds(nextNormalized);
          setPortalData((prev) => mergeHydratedPortalData(prev, nextNormalized));
          setPublicSiteConfig(nextNormalized.siteCustomization);
          void updateCachedPortalData({
            role: data.role === 'admin' ? 'admin' : 'student',
            admissionNo: data.student?.admissionNo || activeAdmissionSession?.admissionNo,
            student: data.role === 'student' ? data.student : undefined,
            portalData: nextNormalized,
          });
          void cachePublicTheme(nextNormalized.siteCustomization);
        }
        if (data.role === 'student' && data.student) {
          setActiveAdmissionSession(data.student);
        }
      }
    } catch {
      // Ignore transient network errors during background sync
    } finally {
      window.clearTimeout(timer);
      isRefreshingRef.current = false;
    }
  }, [authToken, screen, handleLock, recordSavedPhotoIds]);

  // Sync updates automatically across computers/browsers without blocking UI
  useEffect(() => {
    if (!authToken || authToken === 'offline-session' || screen === 'lock') return;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshFromServer();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshFromServer();
      }
    }, 25000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [authToken, screen, refreshFromServer]);

  useEffect(() => {
    if (screen === 'out-of-syllabus' && portalData.hiddenSubjects.outOfSyllabus) {
      setScreen(isAdminSession ? 'admin' : 'chooser');
    } else if (
      screen === 'out-of-syllabus' &&
      outOfSyllabusView === 'english-course' &&
      portalData.hiddenSubjects.englishCourse
    ) {
      setOutOfSyllabusView('hub');
    } else if (
      screen === 'out-of-syllabus' &&
      outOfSyllabusView === 'kusruthi' &&
      portalData.hiddenSubjects.kusruthiQuestions
    ) {
      setOutOfSyllabusView('hub');
    } else if (screen === 'maths' && portalData.hiddenSubjects.maths) {
      setScreen(isAdminSession ? 'admin' : 'chooser');
    } else if (screen === 'english' && portalData.hiddenSubjects.english) {
      setScreen(isAdminSession ? 'admin' : 'chooser');
    } else if (screen === 'adab' && portalData.hiddenSubjects.adab) {
      setScreen(isAdminSession ? 'admin' : 'chooser');
    } else if (
      screen === 'custom' &&
      (!openCustomSubjectId || portalData.hiddenSubjects.custom?.[openCustomSubjectId])
    ) {
      setScreen(isAdminSession ? 'admin' : 'chooser');
    }
  }, [screen, outOfSyllabusView, portalData.hiddenSubjects, openCustomSubjectId, isAdminSession]);

  const persistData = async (nextData: PortalData) => {
    const normalizedOptimistic = normalizePortalData(nextData);
    setPortalData(normalizedOptimistic);

    if (normalizedOptimistic.adminKey && normalizedOptimistic.adminKey.trim()) {
      cloudVaultSecretsRef.current.adminKey = normalizedOptimistic.adminKey.trim();
    }
    const nextPasswordsMap = {
      ...(cloudVaultSecretsRef.current.passwordsByAdmission || {}),
    };
    normalizedOptimistic.admissionNumbers.forEach((item) => {
      if (item.password && item.password.trim()) {
        nextPasswordsMap[item.admissionNo] = item.password;
      }
    });
    cloudVaultSecretsRef.current.passwordsByAdmission = nextPasswordsMap;

    if (!authToken) {
      setSaveStatus({ text: 'Not Signed In', isError: true });
      return;
    }

    if (authToken === 'offline-session' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setSaveStatus({ text: 'Offline Mode (Connect to Save)', isError: true });
      return;
    }

    const saveSeq = ++latestSaveSeqRef.current;
    isSavingRef.current = true;
    setSaveStatus({ text: 'Saving...', isError: false });
    const payloadToSend = stripAlreadySavedPhotoData(
      normalizedOptimistic,
      savedPhotoIdsRef.current
    );
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch('/api/admin/data', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ portalData: payloadToSend }),
        signal: controller.signal,
      });

      if (res.status === 401 || res.status === 403) {
        if (saveSeq === latestSaveSeqRef.current) {
          setSaveStatus({ text: 'Session Expired', isError: true });
        }
        handleLock();
        return;
      }

      if (!res.ok) {
        if (saveSeq === latestSaveSeqRef.current) {
          setSaveStatus({ text: 'Sync Error', isError: true });
        }
        return;
      }

      recordSavedPhotoIds(normalizedOptimistic);
      const json = await res.json();
      if (json && json.portalData) {
        const syncedNormalized = normalizePortalData(json.portalData);
        recordSavedPhotoIds(syncedNormalized);
        lastPortalSnapshotRef.current = JSON.stringify(json.portalData);
        if (saveSeq === latestSaveSeqRef.current) {
          let mergedForCloudVault = syncedNormalized;
          setPortalData((prev) => {
            mergedForCloudVault = mergeHydratedPortalData(prev, syncedNormalized);
            return mergedForCloudVault;
          });
          setPublicSiteConfig(syncedNormalized.siteCustomization);
          void cachePublicTheme(syncedNormalized.siteCustomization);
          void updateCachedPortalData({
            role: isAdminSession ? 'admin' : 'student',
            admissionNo: activeAdmissionSession?.admissionNo,
            portalData: mergedForCloudVault,
          });
          void syncPortalDataToCloudVault(mergedForCloudVault, cloudVaultSecretsRef.current);
        }
      }
      if (saveSeq === latestSaveSeqRef.current) {
        setSaveStatus({ text: 'Saved', isError: false });
      }
    } catch {
      if (saveSeq === latestSaveSeqRef.current) {
        setSaveStatus({ text: 'Connection Error', isError: true });
      }
    } finally {
      window.clearTimeout(timer);
      if (saveSeq === latestSaveSeqRef.current) {
        isSavingRef.current = false;
      }
    }
  };

  const handleRevealPasswords = async (
    adminPassword: string
  ): Promise<
    | { ok: true; adminKey: string; passwordsByAdmission: Record<string, string> }
    | { ok: false; error: string }
  > => {
    if (!authToken) {
      return { ok: false, error: 'Admin session expired. Please unlock again.' };
    }
    try {
      const res = await fetch('/api/admin/reveal-passwords', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ password: adminPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json.error || 'Incorrect Admin Password.' };
      }
      const resolvedAdminKey = String(json.adminKey || '');
      const resolvedPasswordsMap =
        json.passwordsByAdmission && typeof json.passwordsByAdmission === 'object'
          ? (json.passwordsByAdmission as Record<string, string>)
          : {};
      cloudVaultSecretsRef.current = {
        adminKey: resolvedAdminKey,
        passwordsByAdmission: resolvedPasswordsMap,
      };
      if (json.portalData) {
        const syncedNormalized = normalizePortalData(json.portalData);
        recordSavedPhotoIds(syncedNormalized);
        lastPortalSnapshotRef.current = JSON.stringify(json.portalData);
        setPortalData(syncedNormalized);
        void syncPortalDataToCloudVault(syncedNormalized, cloudVaultSecretsRef.current);
      }
      return {
        ok: true,
        adminKey: resolvedAdminKey,
        passwordsByAdmission: resolvedPasswordsMap,
      };
    } catch {
      return { ok: false, error: 'Unable to reach server. Please try again.' };
    }
  };

  const handleSaveOwnProfile = async (
    payload: AccountProfileFormPayload
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!authToken) {
      return { ok: false, error: 'Session expired. Please log in again.' };
    }
    if (authToken === 'offline-session' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return { ok: false, error: 'You are offline. Reconnect to update your profile.' };
    }
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleLock();
        return { ok: false, error: json.error || 'Session expired. Please log in again.' };
      }
      if (!res.ok) {
        return { ok: false, error: json.error || 'Failed to save profile changes.' };
      }
      if (json.portalData) {
        const syncedNormalized = normalizePortalData(json.portalData);
        lastPortalSnapshotRef.current = JSON.stringify(json.portalData);
        setPortalData(syncedNormalized);
        setPublicSiteConfig(syncedNormalized.siteCustomization);
        void updateCachedPortalData({
          role: isAdminSession ? 'admin' : 'student',
          admissionNo: json.student?.admissionNo || activeAdmissionSession?.admissionNo,
          student: json.role === 'student' ? json.student : undefined,
          portalData: syncedNormalized,
        });
        if (isAdminSession) {
          void syncPortalDataToCloudVault(syncedNormalized, cloudVaultSecretsRef.current);
        }
      }
      if (json.role === 'student' && json.student) {
        setActiveAdmissionSession(json.student);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to connect to server. Please try again.' };
    }
  };

  const handleSaveOwnPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!authToken) {
      return { ok: false, error: 'Session expired. Please log in again.' };
    }
    if (authToken === 'offline-session' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return { ok: false, error: 'You are offline. Reconnect to change your password.' };
    }
    try {
      const res = await fetch('/api/account/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401 && json.error === 'Session expired. Please log in again.') {
        handleLock();
        return { ok: false, error: json.error };
      }
      if (!res.ok) {
        return { ok: false, error: json.error || 'Failed to update password.' };
      }
      if (isAdminSession && newPassword.trim()) {
        cloudVaultSecretsRef.current.adminKey = newPassword.trim();
      }
      if (json.portalData) {
        const syncedNormalized = normalizePortalData(json.portalData);
        lastPortalSnapshotRef.current = JSON.stringify(json.portalData);
        setPortalData(syncedNormalized);
        void updateCachedPortalData({
          role: isAdminSession ? 'admin' : 'student',
          admissionNo: json.student?.admissionNo || activeAdmissionSession?.admissionNo,
          student: json.role === 'student' ? json.student : undefined,
          portalData: syncedNormalized,
        });
        if (isAdminSession) {
          void syncPortalDataToCloudVault(syncedNormalized, cloudVaultSecretsRef.current);
        }
      }
      if (json.role === 'student' && json.student) {
        setActiveAdmissionSession(json.student);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to connect to server. Please try again.' };
    }
  };

  const triggerLockError = (msg: string) => {
    setLoginError(msg);
    setShakeKey((k) => k + 1);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;

    const enteredAdmission = admissionInput.trim();
    const enteredPassword = passwordInput.trim();

    if (!enteredAdmission && !enteredPassword) {
      triggerLockError('Please enter Admission No & Password, or Admin Password.');
      return;
    }

    setIsLoggingIn(true);
    setLoginError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admissionNo: enteredAdmission,
          password: enteredPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        triggerLockError(json.error || 'Invalid Admission No or Password. Please try again.');
        return;
      }

      resetModalStates();
      setAuthToken(json.token || null);
      const nextNormalized = normalizePortalData(json.portalData);
      savedPhotoIdsRef.current.clear();
      recordSavedPhotoIds(nextNormalized);
      setPortalData(nextNormalized);
      setPublicSiteConfig(nextNormalized.siteCustomization);
      void cachePublicTheme(nextNormalized.siteCustomization);
      void cacheOfflineSession({
        role: json.role === 'admin' ? 'admin' : 'student',
        admissionNo: json.student?.admissionNo || enteredAdmission,
        password: enteredPassword || enteredAdmission,
        student: json.student || null,
        portalData: nextNormalized,
      });
      setSaveStatus({ text: 'Saved', isError: false });
      setAdmissionInput('');
      setPasswordInput('');
      setShowPassword(false);
      setLoginError('');

      if (json.role === 'admin') {
        setIsAdminSession(true);
        setActiveAdmissionSession(null);
        setScreen('admin');
      } else {
        setIsAdminSession(false);
        setActiveAdmissionSession(json.student || null);
        setScreen('chooser');
      }
    } catch {
      const offlineResult = await verifyOfflineLogin({
        admissionNo: enteredAdmission,
        password: enteredPassword,
      });
      if (offlineResult.ok) {
        resetModalStates();
        setAuthToken('offline-session');
        const cachedNormalized = normalizePortalData(offlineResult.portalData);
        savedPhotoIdsRef.current.clear();
        recordSavedPhotoIds(cachedNormalized);
        setPortalData(cachedNormalized);
        setPublicSiteConfig(cachedNormalized.siteCustomization);
        setSaveStatus({ text: 'Offline Mode', isError: false });
        setAdmissionInput('');
        setPasswordInput('');
        setShowPassword(false);
        setLoginError('');
        if (offlineResult.role === 'admin') {
          setIsAdminSession(true);
          setActiveAdmissionSession(null);
          setScreen('admin');
        } else {
          setIsAdminSession(false);
          setActiveAdmissionSession(offlineResult.student || null);
          setScreen('chooser');
        }
        return;
      }
      triggerLockError('Cannot connect to server. Please check your saved offline credentials or reconnect.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const isVisibleInChooser = (key: 'out-of-syllabus' | 'english' | 'maths' | 'adab' | string) => {
    if (key === 'out-of-syllabus') return !portalData.hiddenSubjects.outOfSyllabus;
    if (key === 'english') return !portalData.hiddenSubjects.english;
    if (key === 'maths') return !portalData.hiddenSubjects.maths;
    if (key === 'adab') return !portalData.hiddenSubjects.adab;
    return !portalData.hiddenSubjects.custom?.[key];
  };

  const handleOpenSubject = (subject: string) => {
    if (!isVisibleInChooser(subject)) return;
    resetModalStates();
    if (subject === 'out-of-syllabus') {
      setOutOfSyllabusView('hub');
      setScreen('out-of-syllabus');
    } else if (subject === 'maths') {
      setScreen('maths');
    } else if (subject === 'english') {
      setScreen('english');
    } else if (subject === 'adab') {
      setScreen('adab');
    } else {
      setOpenCustomSubjectId(subject);
      setScreen('custom');
    }
  };

  const loadChapterMedia = useCallback(
    async (target: {
      ownerType: 'maths' | 'maths-solution' | 'english' | 'adab' | 'custom';
      ownerId: string;
      subjectId?: string;
      sectionId?: string;
    }): Promise<MathsUnitPhoto[]> => {
      if (!authToken) return [];
      const cacheKey =
        target.ownerType === 'custom'
          ? `custom:${target.subjectId || ''}:${target.sectionId || ''}`
          : `${target.ownerType}:${target.ownerId}`;

      const applyPhotosToState = (photos: MathsUnitPhoto[]) => {
        photos.forEach((p) => {
          if (p.id && p.imageData) {
            savedPhotoIdsRef.current.add(p.id);
          }
        });
        setPortalData((prev) => {
          if (target.ownerType === 'maths') {
            return {
              ...prev,
              maths: prev.maths.map((u) => (u.id === target.ownerId ? { ...u, photos } : u)),
            };
          }
          if (target.ownerType === 'maths-solution') {
            return {
              ...prev,
              maths: prev.maths.map((u) =>
                u.id === target.ownerId ? { ...u, solutionPhotos: photos } : u
              ),
            };
          }
          if (target.ownerType === 'english') {
            return {
              ...prev,
              english: prev.english.map((c) => (c.id === target.ownerId ? { ...c, photos } : c)),
            };
          }
          if (target.ownerType === 'adab') {
            return {
              ...prev,
              adabChapters: prev.adabChapters.map((ch) =>
                ch.id === target.ownerId ? { ...ch, photos } : ch
              ),
            };
          }
          return {
            ...prev,
            customSubjects: prev.customSubjects.map((s) =>
              s.id === target.subjectId
                ? {
                    ...s,
                    sections: s.sections.map((sec) =>
                      sec.id === target.sectionId ? { ...sec, photos } : sec
                    ),
                  }
                : s
            ),
          };
        });
      };

      setLoadingMediaKey(cacheKey);
      try {
        if (authToken === 'offline-session' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          const cached = await getCachedChapterMedia(cacheKey);
          if (cached && cached.length > 0) {
            applyPhotosToState(cached);
            return cached;
          }
          return [];
        }

        const params = new URLSearchParams({ ownerType: target.ownerType });
        if (target.ownerType === 'custom') {
          params.set('subjectId', target.subjectId || '');
          params.set('sectionId', target.sectionId || '');
        } else {
          params.set('ownerId', target.ownerId);
        }
        const res = await fetch(`/api/portal/media?${params.toString()}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) {
          const cached = await getCachedChapterMedia(cacheKey);
          if (cached && cached.length > 0) {
            applyPhotosToState(cached);
            return cached;
          }
          return [];
        }
        const json = await res.json().catch(() => null);
        const photos: MathsUnitPhoto[] = Array.isArray(json?.photos) ? json.photos : [];
        if (photos.length > 0) {
          void cacheChapterMedia(cacheKey, photos);
        }
        applyPhotosToState(photos);
        return photos;
      } catch {
        const cached = await getCachedChapterMedia(cacheKey);
        if (cached && cached.length > 0) {
          applyPhotosToState(cached);
          return cached;
        }
        return [];
      } finally {
        setLoadingMediaKey((prev) => (prev === cacheKey ? null : prev));
      }
    },
    [authToken]
  );

  const handleOpenUnit = (unitId: string) => {
    setOpenUnitId(unitId);
    setShowFigureItOut(false);
    setShowSolutionQA(false);
    setRevealedAnswers({});
    const target = portalData.maths.find((u) => u.id === unitId);
    if (target?.photos && target.photos.some((p) => !p.imageData)) {
      void loadChapterMedia({ ownerType: 'maths', ownerId: unitId });
    }
    if (target?.solutionPhotos && target.solutionPhotos.some((p) => !p.imageData)) {
      void loadChapterMedia({ ownerType: 'maths-solution', ownerId: unitId });
    }
  };

  const handleOpenMathsSolution = (unit: PortalData['maths'][number]) => {
    setShowSolutionQA(false);
    setRevealedAnswers({});
    setShowFigureItOut(true);
    if (unit.solutionPhotos && unit.solutionPhotos.some((p) => !p.imageData)) {
      void loadChapterMedia({ ownerType: 'maths-solution', ownerId: unit.id });
    }
  };

  const handleOpenChapter = (chapterId: string) => {
    setOpenChapterId(chapterId);
    setShowWordMeaning(false);
    setShowPhrases(false);
    const target = portalData.english.find((c) => c.id === chapterId);
    if (target?.photos && target.photos.some((p) => !p.imageData)) {
      void loadChapterMedia({ ownerType: 'english', ownerId: chapterId });
    }
  };

  const handleOpenAdabChapter = (chapterId: string) => {
    setOpenAdabChapterId(chapterId);
    const target = portalData.adabChapters.find((ch) => ch.id === chapterId);
    if (target?.photos && target.photos.some((p) => !p.imageData)) {
      void loadChapterMedia({ ownerType: 'adab', ownerId: chapterId });
    }
  };

  const handleOpenCustomSection = (subjectId: string, sectionId: string) => {
    setOpenCustomSectionId(sectionId);
    const subj = portalData.customSubjects.find((s) => s.id === subjectId);
    const sec = subj?.sections.find((item) => item.id === sectionId);
    if (sec?.photos && sec.photos.some((p) => !p.imageData)) {
      void loadChapterMedia({
        ownerType: 'custom',
        ownerId: sectionId,
        subjectId,
        sectionId,
      });
    }
  };

  const visibleMathsUnits = portalData.maths.filter((u) => !u.hidden);
  const visibleEnglishChapters = portalData.english.filter((c) => !c.hidden);
  const visibleAdabChapters = portalData.adabChapters.filter((c) => !c.hidden);

  const activeUnit = visibleMathsUnits.find((u) => u.id === openUnitId) || null;
  const activeMathsPhotos = activeUnit?.photos || [];
  const activeChapter = visibleEnglishChapters.find((c) => c.id === openChapterId) || null;
  const activeAdabChapter = visibleAdabChapters.find((c) => c.id === openAdabChapterId) || null;
  const activeCustomSubject =
    portalData.customSubjects.find((s) => s.id === openCustomSubjectId) || null;
  const visibleCustomSections = activeCustomSubject
    ? activeCustomSubject.sections.filter((sec) => !sec.hidden)
    : [];
  const activeCustomSection =
    visibleCustomSections.find((sec) => sec.id === openCustomSectionId) || null;

  const liveAdmissionSession = activeAdmissionSession
    ? portalData.admissionNumbers.find(
        (item) =>
          item.admissionNo.trim().toLowerCase() ===
          activeAdmissionSession.admissionNo.trim().toLowerCase()
      ) || activeAdmissionSession
    : null;

  const canStudentMessageAdmin = Boolean(liveAdmissionSession?.allowMessage);

  const showStudentMessageCorner =
    liveAdmissionSession !== null &&
    screen !== 'lock' &&
    screen !== 'admin' &&
    !(screen === 'out-of-syllabus' && outOfSyllabusView === 'english-course');

  const visibleStudentMessages = liveAdmissionSession
    ? portalData.messages.filter((msg) => {
        if (msg.audience !== 'own') return true;
        return (
          (msg.targetAdmissionNo || '').trim().toLowerCase() ===
          liveAdmissionSession.admissionNo.trim().toLowerCase()
        );
      })
    : [];

  const myStudentMessages = liveAdmissionSession
    ? portalData.studentMessages.filter(
        (m) =>
          m.admissionNo.trim().toLowerCase() ===
          liveAdmissionSession.admissionNo.trim().toLowerCase()
      )
    : [];

  const handleSendStudentMessageToAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSendingStudentMsg) return;
    setStudentMsgError('');
    setStudentMsgSuccess('');
    if (!liveAdmissionSession || !liveAdmissionSession.allowMessage) {
      setStudentMsgError('Admin has not allowed messaging for your Admission No yet.');
      return;
    }
    const body = studentMsgBody.trim();
    if (!body) {
      setStudentMsgError('Please enter your message for Admin.');
      return;
    }
    if (!authToken) {
      setStudentMsgError('Session expired. Please log in again.');
      return;
    }
    if (authToken === 'offline-session' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setStudentMsgError('You are offline. Reconnect to send a message to Admin.');
      return;
    }

    setIsSendingStudentMsg(true);
    try {
      const res = await fetch('/api/student/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: studentMsgTitle.trim(),
          body,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStudentMsgError(json.error || 'Failed to send message.');
        if (res.status === 403) {
          void refreshFromServer();
        }
        return;
      }
      if (json && json.portalData) {
        setPortalData(normalizePortalData(json.portalData));
      }
      setStudentMsgTitle('');
      setStudentMsgBody('');
      setStudentMsgSuccess('Message sent to Admin.');
    } catch {
      setStudentMsgError('Unable to reach server. Please try again.');
    } finally {
      setIsSendingStudentMsg(false);
    }
  };

  const dynamicFontRule =
    siteConfig.fontFamily === 'classic'
      ? 'body { font-family: Georgia, "Times New Roman", serif !important; } .font-display { font-family: Georgia, "Times New Roman", serif !important; }'
      : siteConfig.fontFamily === 'mono'
      ? 'body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace !important; } .font-display { font-family: ui-monospace, SFMono-Regular, Menlo, monospace !important; }'
      : '';

  const dynamicOverlayAlpha = (siteConfig.overlayOpacity / 100).toFixed(2);
  const dynamicGlassAlpha = (siteConfig.cardGlassOpacity / 100).toFixed(2);
  const dynamicThemeStyle = `
    .lock-bg, .maths-bg, .english-bg, .admin-bg {
      background-image:
        linear-gradient(180deg, rgba(2, 6, 23, ${dynamicOverlayAlpha}) 0%, rgba(2, 6, 23, ${dynamicOverlayAlpha}) 100%),
        url("${siteConfig.siteBgUrl.replace(/"/g, '\\"')}") !important;
    }
    .glass-card {
      background: rgba(15, 23, 42, ${dynamicGlassAlpha}) !important;
    }
    ${dynamicFontRule}
    ${siteConfig.customCss || ''}
  `;

  const loginCustomBlocks = siteConfig.customBlocks.filter(
    (b) => b.placement === 'login' || b.placement === 'both'
  );
  const chooserCustomBlocks = siteConfig.customBlocks.filter(
    (b) => b.placement === 'chooser' || b.placement === 'both'
  );

  // ==================== LOCK SCREEN (WEB FULL SCREEN) ====================
  if (screen === 'lock') {
    return (
      <main className="min-h-screen w-full relative overflow-hidden flex flex-col bg-slate-950">
        <style>{dynamicThemeStyle}</style>
        <img
          src={siteConfig.loginBgUrl}
          alt="Portal login background"
          className="fixed inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
        />
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background: `rgba(2, 6, 23, ${Math.min(0.85, siteConfig.overlayOpacity / 100)})`,
          }}
        />

        <div
          key={shakeKey}
          className={`relative z-10 w-full min-h-screen p-6 sm:p-10 flex flex-col justify-center items-center gap-4 ${
            shakeKey > 0 ? 'animate-shake' : 'animate-fade-up'
          }`}
        >
          {siteConfig.announcementBanner && siteConfig.showAnnouncementOnLogin && (
            <div className="w-full max-w-md mx-auto rounded-2xl bg-amber-400/20 backdrop-blur-md border border-amber-300/40 px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-amber-100 shadow-lg">
              {siteConfig.announcementBanner}
            </div>
          )}

          <div
            className={`w-full max-w-md mx-auto ${siteConfig.cardCornerRadius} bg-slate-950/55 backdrop-blur-md border border-white/25 p-6 sm:p-8 shadow-2xl`}
          >
            <div className="flex flex-col items-center text-center mb-7">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden shadow-xl ring-2 ring-white/40 mb-4">
                <img
                  src={siteConfig.loginLogoUrl}
                  alt={siteConfig.portalName}
                  className="w-full h-full object-cover"
                />
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                {siteConfig.portalName}
              </h1>
              <p className="text-sm sm:text-base text-white/85 mt-2">
                {siteConfig.loginSubtitle}
              </p>
            </div>

            <form onSubmit={handleUnlockSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="portalAdmissionInput"
                  className="block text-xs font-bold uppercase tracking-wider text-white/90 mb-2"
                >
                  Admission No
                </label>
                <input
                  id="portalAdmissionInput"
                  type="text"
                  value={admissionInput}
                  onChange={(e) => {
                    setAdmissionInput(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Enter Admission No"
                  autoFocus
                  autoComplete="username"
                  className="w-full px-4 py-4 rounded-2xl bg-slate-950/55 border border-white/30 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-base font-semibold transition-all"
                />
              </div>

              <div>
                <label
                  htmlFor="portalPasswordInput"
                  className="block text-xs font-bold uppercase tracking-wider text-white/90 mb-2"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="portalPasswordInput"
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    placeholder="Enter Password"
                    autoComplete="current-password"
                    className="w-full pl-4 pr-12 py-4 rounded-2xl bg-slate-950/55 border border-white/30 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-300 text-base font-semibold transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white/85 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="rounded-2xl bg-rose-500/35 border border-rose-300/45 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-100 flex items-center gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-rose-200 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                style={{
                  background: `linear-gradient(90deg, ${siteConfig.accentFrom}, ${siteConfig.accentTo})`,
                }}
                className="w-full py-4 px-6 rounded-2xl text-white font-display font-extrabold text-base shadow-xl hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-5 h-5" />
                <span>{isLoggingIn ? 'Logging in...' : siteConfig.loginButtonText}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {loginCustomBlocks.length > 0 && (
            <div className="w-full max-w-md mx-auto space-y-2.5">
              {loginCustomBlocks.map((blk) => (
                <div
                  key={blk.id}
                  className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/20 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-white">{blk.title}</span>
                    {blk.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-300/20 text-amber-200">
                        {blk.badge}
                      </span>
                    )}
                  </div>
                  {blk.body && <p className="text-xs text-white/80 whitespace-pre-line">{blk.body}</p>}
                  {blk.linkUrl && (
                    <a
                      href={blk.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-cyan-200 hover:underline pt-1"
                    >
                      <span>{blk.linkLabel || 'Open Link'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}

          {siteConfig.footerNote && (
            <p className="text-xs font-semibold text-white/75 text-center">{siteConfig.footerNote}</p>
          )}
        </div>
      </main>
    );
  }

  // ==================== ADMIN SCREEN ====================
  if (screen === 'admin') {
    return (
      <>
        <style>{dynamicThemeStyle}</style>
        <AdminDashboard
          authToken={authToken}
          portalData={portalData}
          saveStatus={saveStatus}
          activeTab={adminTab}
          onChangeTab={setAdminTab}
          onPersist={(nextData) => {
            void persistData(nextData);
          }}
          onRevealPasswords={handleRevealPasswords}
          onRefreshPortalData={refreshFromServer}
          onLoadChapterMedia={loadChapterMedia}
          onOpenMyProfile={(tab) => setAccountModalTab(tab)}
          onOpenSubject={handleOpenSubject}
          onLock={handleLock}
        />
        {siteConfig.showProfileMenu && (
          <ProfileCornerMenu
            isAdmin
            displayName={portalData.adminProfile?.displayName || 'Admin'}
            subtitle={portalData.adminProfile?.roleTitle || 'Administrator'}
            phone={portalData.adminProfile?.phone}
            bio={portalData.adminProfile?.bio}
            profilePhoto={portalData.adminProfile?.profilePhoto}
            onEditProfile={() => setAccountModalTab('profile')}
            onChangePassword={() => setAccountModalTab('password')}
            onSwitchLogin={handleLock}
            onLogout={handleLock}
          />
        )}
        <ProfileAccountModal
          isOpen={accountModalTab !== null}
          initialTab={accountModalTab || 'profile'}
          isAdmin
          initialName={portalData.adminProfile?.displayName || 'Admin'}
          initialSubtitle={portalData.adminProfile?.roleTitle || 'Administrator'}
          initialPhone={portalData.adminProfile?.phone || ''}
          initialBio={portalData.adminProfile?.bio || ''}
          initialPhoto={portalData.adminProfile?.profilePhoto || ''}
          onClose={() => setAccountModalTab(null)}
          onSaveProfile={handleSaveOwnProfile}
          onSavePassword={handleSaveOwnPassword}
        />
        {!isOnline && (
          <div className="fixed bottom-4 left-4 z-50 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-300/40 backdrop-blur-md text-amber-200 text-xs font-bold flex items-center gap-1.5 shadow-lg pointer-events-none">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Offline Mode</span>
          </div>
        )}
      </>
    );
  }

  // ==================== SHARED STUDENT SHELL HELPERS ====================
  const visibleCustomSubjects = portalData.customSubjects.filter((s) => isVisibleInChooser(s.id));
  const hasAnyVisibleSubject =
    isVisibleInChooser('out-of-syllabus') ||
    isVisibleInChooser('english') ||
    isVisibleInChooser('maths') ||
    isVisibleInChooser('adab') ||
    visibleCustomSubjects.length > 0;

  return (
    <div className="relative min-h-screen w-full">
      <style>{dynamicThemeStyle}</style>
      {/* ==================== ADMISSION SUBJECT CHOOSER (FULL SCREEN) ==================== */}
      {screen === 'chooser' && (
        <section className="min-h-screen w-full lock-bg animate-gradient-slow p-3 sm:p-6">
          <div className="w-full space-y-6 animate-fade-up">
            {siteConfig.announcementBanner && (
              <div className="rounded-2xl bg-amber-400/20 backdrop-blur-md border border-amber-300/40 px-5 py-3 text-center text-xs sm:text-sm font-bold text-amber-100 shadow-lg">
                {siteConfig.announcementBanner}
              </div>
            )}
            <header className="glass-panel rounded-3xl p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-2xl">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full overflow-hidden shadow-lg ring-2 ring-white/40 shrink-0">
                  <img
                    src={siteConfig.loginLogoUrl}
                    alt={siteConfig.portalName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                      {siteConfig.chooserBadgeText}
                    </span>
                    {activeAdmissionSession && (
                      <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold bg-white/15 text-white border border-white/20">
                        Ad. No: {activeAdmissionSession.admissionNo}
                      </span>
                    )}
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    {siteConfig.welcomePrefix},{' '}
                    {activeAdmissionSession?.studentName || (isAdminSession ? 'Admin' : 'Student')}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setAccountModalTab('profile')}
                  className="px-4 py-2.5 rounded-2xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Profile &amp; Password</span>
                </button>
                {isAdminSession && (
                  <button
                    type="button"
                    onClick={() => setScreen('admin')}
                    className="px-4 py-2.5 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <SlidersVertical className="w-4 h-4" />
                    <span>Admin Panel</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLock}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </header>

            {!hasAnyVisibleSubject ? (
              <div className="glass-card rounded-3xl p-8 text-center text-white/85">
                <p className="font-display text-xl font-bold mb-1">No Subjects Available</p>
                <p className="text-sm text-white/75">
                  All subjects are currently hidden by the administrator.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {isVisibleInChooser('out-of-syllabus') && (() => {
                  const visibleOutBoxesCount =
                    (!portalData.hiddenSubjects.englishCourse ? 1 : 0) +
                    (!portalData.hiddenSubjects.kusruthiQuestions ? 1 : 0);
                  const visibleOutLabels = [
                    !portalData.hiddenSubjects.englishCourse ? 'English Course' : null,
                    !portalData.hiddenSubjects.kusruthiQuestions ? 'MIND YOU LOGIC' : null,
                  ].filter(Boolean) as string[];
                  const outSubtitle =
                    visibleOutLabels.length > 0
                      ? visibleOutLabels.join(' · ')
                      : 'All Out of Syllabus boxes are currently hidden.';
                  return (
                    <button
                      type="button"
                      onClick={() => handleOpenSubject('out-of-syllabus')}
                      className="group text-left glass-card rounded-3xl p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[190px]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-cyan-400/20 border border-cyan-300/35 flex items-center justify-center shadow-lg shrink-0">
                          <Compass className="w-6 h-6 text-cyan-200" />
                        </div>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-300/20 text-cyan-200">
                          {visibleOutBoxesCount} {visibleOutBoxesCount === 1 ? 'Box' : 'Boxes'}
                        </span>
                      </div>
                      <div className="mt-5">
                        <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
                          {siteConfig.outOfSyllabusTitle}
                        </h2>
                        <p className="text-sm text-white/80 mt-1">{outSubtitle}</p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-cyan-200 group-hover:translate-x-1 transition-transform">
                        <span>Open {siteConfig.outOfSyllabusTitle}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })()}

                {isVisibleInChooser('english') && (
                  <button
                    type="button"
                    onClick={() => handleOpenSubject('english')}
                    className={`group text-left glass-card ${siteConfig.cardCornerRadius} p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[190px]`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/35 flex items-center justify-center shadow-lg shrink-0">
                        <BookOpen className="w-6 h-6 text-amber-200" />
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-300/20 text-amber-200">
                        {visibleEnglishChapters.length}{' '}
                        {visibleEnglishChapters.length === 1 ? 'Chapter' : 'Chapters'}
                      </span>
                    </div>
                    <div className="mt-5">
                      <h2 className="font-display text-2xl font-extrabold text-white">
                        {siteConfig.englishTitle}
                      </h2>
                      <p className="text-sm text-white/80 mt-1">{siteConfig.englishSubtitle}</p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                      <span>Open {siteConfig.englishTitle} Portal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                )}

                {isVisibleInChooser('maths') && (
                  <button
                    type="button"
                    onClick={() => handleOpenSubject('maths')}
                    className={`group text-left glass-card ${siteConfig.cardCornerRadius} p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[190px]`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-cyan-400/20 border border-cyan-300/35 flex items-center justify-center shadow-lg shrink-0">
                        <SquareRadical className="w-6 h-6 text-cyan-200" />
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-300/20 text-cyan-200">
                        {visibleMathsUnits.length}{' '}
                        {visibleMathsUnits.length === 1 ? 'Box' : 'Boxes'}
                      </span>
                    </div>
                    <div className="mt-5">
                      <h2 className="font-display text-2xl font-extrabold text-white">
                        {siteConfig.mathsTitle}
                      </h2>
                      <p className="text-sm text-white/80 mt-1">{siteConfig.mathsSubtitle}</p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-cyan-200 group-hover:translate-x-1 transition-transform">
                      <span>Open {siteConfig.mathsTitle} Portal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                )}

                {isVisibleInChooser('adab') && (
                  <button
                    type="button"
                    onClick={() => handleOpenSubject('adab')}
                    className={`group text-left glass-card ${siteConfig.cardCornerRadius} p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[190px]`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center shadow-lg shrink-0">
                        <Award className="w-6 h-6 text-emerald-200" />
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-300/20 text-emerald-200">
                        {visibleAdabChapters.length}{' '}
                        {visibleAdabChapters.length === 1 ? 'Chapter' : 'Chapters'}
                      </span>
                    </div>
                    <div className="mt-5">
                      <h2 className="font-display text-2xl font-extrabold text-white">
                        {siteConfig.adabTitle}
                      </h2>
                      <p className="text-sm text-white/80 mt-1">{siteConfig.adabSubtitle}</p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200 group-hover:translate-x-1 transition-transform">
                      <span>Open {siteConfig.adabTitle} Portal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                )}

                {visibleCustomSubjects.map((subj) => {
                  const visibleCount = subj.sections.filter((sec) => !sec.hidden).length;
                  const isScience =
                    subj.id === 'subj-science' || subj.name.trim().toLowerCase() === 'science';
                  return (
                    <button
                      key={subj.id}
                      type="button"
                      onClick={() => handleOpenSubject(subj.id)}
                      className={`group text-left glass-card ${siteConfig.cardCornerRadius} p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[190px]`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`w-12 h-12 rounded-2xl border flex items-center justify-center shadow-lg shrink-0 ${
                            isScience
                              ? 'bg-teal-400/20 border-teal-300/35'
                              : 'bg-fuchsia-400/20 border-fuchsia-300/35'
                          }`}
                        >
                          {isScience ? (
                            <FlaskConical className="w-6 h-6 text-teal-200" />
                          ) : (
                            <Layers className="w-6 h-6 text-fuchsia-200" />
                          )}
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            isScience
                              ? 'bg-teal-300/20 text-teal-200'
                              : 'bg-fuchsia-300/20 text-fuchsia-200'
                          }`}
                        >
                          {visibleCount} {visibleCount === 1 ? 'Chapter' : 'Chapters'}
                        </span>
                      </div>
                      <div className="mt-5">
                        <h2 className="font-display text-2xl font-extrabold text-white truncate">
                          {subj.name}
                        </h2>
                        <p className="text-sm text-white/80 mt-1">
                          {isScience
                            ? 'Chapters, Science photos, and PDF documents.'
                            : `Chapters and detailed notes for ${subj.name}.`}
                        </p>
                      </div>
                      <div
                        className={`mt-4 inline-flex items-center gap-1.5 text-xs font-bold group-hover:translate-x-1 transition-transform ${
                          isScience ? 'text-teal-200' : 'text-fuchsia-200'
                        }`}
                      >
                        <span>Open {subj.name}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {chooserCustomBlocks.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {chooserCustomBlocks.map((blk) => (
                  <div
                    key={blk.id}
                    className={`glass-card ${siteConfig.cardCornerRadius} p-5 space-y-2 shadow-xl`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-extrabold text-white">{blk.title}</h3>
                      {blk.badge && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-300/20 text-amber-200">
                          {blk.badge}
                        </span>
                      )}
                    </div>
                    {blk.body && (
                      <p className="text-sm text-white/80 whitespace-pre-line">{blk.body}</p>
                    )}
                    {blk.linkUrl && (
                      <a
                        href={blk.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-200 hover:underline pt-1"
                      >
                        <span>{blk.linkLabel || 'Open Resource'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}

            {siteConfig.footerNote && (
              <footer className="text-center text-xs font-semibold text-white/75 pt-2">
                {siteConfig.footerNote}
              </footer>
            )}
          </div>
        </section>
      )}

      {/* ==================== MATHS PORTAL (FULL SCREEN) ==================== */}
      {screen === 'maths' && isVisibleInChooser('maths') && (
        <section className="min-h-screen w-full maths-bg animate-gradient-slow p-3 sm:p-6 pb-24">
          <div className="w-full space-y-6 animate-fade-up">
            <header className="glass-panel rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-cyan-400/20 border border-cyan-300/35 flex items-center justify-center shadow-lg shrink-0">
                  <SquareRadical className="w-7 h-7 text-cyan-200" />
                </div>
                <div>
                  <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-cyan-400/20 text-cyan-200 mb-1">
                    Mathematics Portal
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Maths Study Units
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowMiniCalc((prev) => !prev)}
                  className="px-4 py-2.5 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <Calculator className="w-4 h-4" />
                  <span>Calculator</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen(isAdminSession ? 'admin' : 'chooser')}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{isAdminSession ? 'Back to Admin' : 'Subjects'}</span>
                </button>
                {isAdminSession && (
                  <button
                    type="button"
                    onClick={() => setScreen('chooser')}
                    className="px-4 py-2.5 rounded-2xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Subjects</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLock}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </header>

            {visibleMathsUnits.length === 0 ? (
              <div className="glass-card rounded-3xl p-10 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-cyan-400/20 border border-cyan-300/35 flex items-center justify-center mx-auto">
                  <SquareRadical className="w-6 h-6 text-cyan-200" />
                </div>
                <h2 className="font-display text-xl font-bold text-white">No Maths Units Available</h2>
                <p className="text-sm text-white/75">
                  All Maths units are currently hidden by the administrator.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {visibleMathsUnits.map((unit, idx) => {
                  const isIntro =
                    unit.id === 'maths-intro' ||
                    unit.unitLabel.trim().toLowerCase() === 'introduction';
                  const theme = UNIT_BOX_THEMES[idx % UNIT_BOX_THEMES.length];
                  const hasPdf = (unit.photos?.length || 0) > 0;
                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => handleOpenUnit(unit.id)}
                      className={`group text-left glass-card rounded-3xl p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[200px] ${
                        isIntro ? 'ring-1 ring-amber-300/45' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                            isIntro
                              ? 'bg-amber-300/25 text-amber-200 border border-amber-300/40'
                              : theme.pill
                          }`}
                        >
                          {unit.tag || unit.unitLabel}
                        </span>
                        <span className="text-xs font-semibold text-white/75 truncate">
                          {unit.pdfName?.trim() || unit.category}
                        </span>
                      </div>

                      <div className="my-4">
                        <h2 className="font-display text-xl font-extrabold text-white group-hover:text-cyan-200 transition-colors">
                          {unit.title}
                        </h2>
                        {unit.summary && (
                          <p className="text-sm text-white/80 mt-1.5 line-clamp-2">{unit.summary}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs font-bold">
                        <span className="text-amber-200 tabular-nums">
                          {hasPdf
                            ? `${unit.photos!.length} ${unit.photos!.length === 1 ? 'PDF Page' : 'PDF Pages'}`
                            : (unit.solutionPhotos?.length || 0) > 0
                              ? `Solution: ${unit.solutionPhotos!.length} ${unit.solutionPhotos!.length === 1 ? 'Page' : 'Pages'}`
                              : `${unit.figureItOutQuestions.length} ${unit.figureItOutQuestions.length === 1 ? 'Question' : 'Questions'}`}
                        </span>
                        <span className="inline-flex items-center gap-1 text-cyan-200 group-hover:translate-x-1 transition-transform">
                          <span>{hasPdf ? 'Open PDF' : isIntro ? 'Open Introduction' : 'Open Unit'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {showMiniCalc && <MiniCalculator onClose={() => setShowMiniCalc(false)} />}

          {/* Full-screen Maths Unit PDF or Notes Modal */}
          {activeUnit && !showFigureItOut && (
            activeMathsPhotos.length > 0 ? (
              <MathsPdfPhotoViewer
                unitLabel={activeUnit.tag || activeUnit.unitLabel}
                unitTitle={activeUnit.title}
                pdfName={activeUnit.pdfName}
                photos={activeMathsPhotos}
                isLoadingPhotos={loadingMediaKey === `maths:${activeUnit.id}`}
                defaultFullscreen
                onCloseFullscreen={() => setOpenUnitId(null)}
                headerAction={(() => {
                  const solPhotoCount = activeUnit.solutionPhotos?.length || 0;
                  const qaCount = activeUnit.figureItOutQuestions.filter(
                    (q) => q.question.trim() || q.answer.trim()
                  ).length;
                  if (solPhotoCount === 0 && qaCount === 0) return undefined;
                  const badgeCount = solPhotoCount > 0 ? solPhotoCount : qaCount;
                  return {
                    label: `Solution (${badgeCount})`,
                    onClick: () => handleOpenMathsSolution(activeUnit),
                  };
                })()}
              />
            ) : (
            <div className="fixed inset-0 z-40 w-full h-full maths-bg animate-gradient-slow">
              <div className="pointer-events-none absolute inset-0 bg-slate-950/45" />
              <div className="relative z-10 w-full h-full overflow-y-auto">
                <div className="w-full min-h-full p-5 sm:p-8 flex flex-col justify-between gap-6 animate-fade-up">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-cyan-400/20 text-cyan-200">
                        {activeUnit.tag || activeUnit.unitLabel}
                      </span>
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-white/85">
                        {activeUnit.category}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white">
                      {activeUnit.title}
                    </h2>
                    {activeUnit.summary && (
                      <p className="text-sm sm:text-base text-white/80">{activeUnit.summary}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenUnitId(null)}
                    aria-label="Close unit"
                    className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 space-y-5">
                  <div className="rounded-2xl bg-slate-950/55 border border-white/15 p-5 sm:p-7">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-200 mb-3">
                      Unit Notes
                    </h3>
                    <div className="text-base sm:text-lg text-white/90 whitespace-pre-line leading-relaxed">
                      {activeUnit.notes || 'No PDF or notes added for this unit yet.'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpenUnitId(null)}
                    className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Units</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenMathsSolution(activeUnit)}
                    className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 text-slate-950 font-display font-extrabold text-sm shadow-xl hover:brightness-105 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" />
                    <span>
                      Solution (
                      {(activeUnit.solutionPhotos?.length || 0) > 0
                        ? activeUnit.solutionPhotos!.length
                        : activeUnit.figureItOutQuestions.length}
                      )
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
            )
          )}

          {/* Full-screen Solution PDF / Photo or Q&A Modal */}
          {activeUnit && showFigureItOut && (() => {
            const activeSolutionPhotos = activeUnit.solutionPhotos || [];
            const cleanedFioQuestions = activeUnit.figureItOutQuestions.filter(
              (q) => q.question.trim() || q.answer.trim()
            );

            if (activeSolutionPhotos.length > 0 && !showSolutionQA) {
              return (
                <MathsPdfPhotoViewer
                  unitLabel={`Solution · ${activeUnit.tag || activeUnit.unitLabel}`}
                  unitTitle={activeUnit.title}
                  pdfName={activeUnit.solutionPdfName}
                  photos={activeSolutionPhotos}
                  isLoadingPhotos={loadingMediaKey === `maths-solution:${activeUnit.id}`}
                  defaultFullscreen
                  onCloseFullscreen={() => {
                    setShowSolutionQA(false);
                    setShowFigureItOut(false);
                  }}
                  headerAction={
                    cleanedFioQuestions.length > 0
                      ? {
                          label: `Solution Q&A (${cleanedFioQuestions.length})`,
                          onClick: () => {
                            setRevealedAnswers({});
                            setShowSolutionQA(true);
                          },
                        }
                      : undefined
                  }
                />
              );
            }

            return (
              <div className="fixed inset-0 z-40 w-full h-full maths-bg animate-gradient-slow">
                <div className="pointer-events-none absolute inset-0 bg-slate-950/45" />
                <div className="relative z-10 w-full h-full overflow-y-auto">
                  <div className="w-full min-h-full p-5 sm:p-8 flex flex-col justify-between gap-6 animate-fade-up">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-amber-300/20 text-amber-200 mb-2">
                        Solution • {activeUnit.unitLabel}
                      </span>
                      <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white">
                        {activeUnit.title}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowSolutionQA(false);
                        setShowFigureItOut(false);
                      }}
                      aria-label="Close Solution"
                      className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex-1">
                    {activeUnit.figureItOutQuestions.length === 0 ? (
                      <div className="rounded-2xl bg-slate-950/50 border border-white/15 p-8 text-center text-base text-white/75">
                        No Solution added for this unit yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {activeUnit.figureItOutQuestions.map((item, idx) => {
                          const isShown = Boolean(revealedAnswers[idx]);
                          return (
                            <div
                              key={idx}
                              className="rounded-2xl bg-slate-950/55 border border-white/15 p-5 sm:p-6 space-y-3 flex flex-col justify-between"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                                    Question {idx + 1}
                                  </span>
                                  <p className="font-display text-base sm:text-lg font-bold text-white mt-1">
                                    {item.question || 'Untitled question'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedAnswers((prev) => ({
                                      ...prev,
                                      [idx]: !prev[idx],
                                    }))
                                  }
                                  className="px-3.5 py-1.5 rounded-xl bg-amber-300/20 hover:bg-amber-300/30 border border-amber-300/35 text-amber-200 text-xs font-bold shrink-0 cursor-pointer"
                                >
                                  {isShown ? 'Hide Answer' : 'Show Answer'}
                                </button>
                              </div>

                              {isShown && (
                                <div className="rounded-xl bg-emerald-400/15 border border-emerald-300/30 px-4 py-3 text-sm sm:text-base font-bold text-emerald-200">
                                  Answer: {item.answer || 'No answer provided'}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeSolutionPhotos.length > 0) {
                          setShowSolutionQA(false);
                        } else {
                          setShowFigureItOut(false);
                        }
                      }}
                      className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>
                        {activeSolutionPhotos.length > 0
                          ? 'Back to Solution PDF'
                          : activeMathsPhotos.length > 0
                            ? 'Back to PDF'
                            : 'Back to Unit Notes'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSolutionQA(false);
                        setShowFigureItOut(false);
                        setOpenUnitId(null);
                      }}
                      className="px-5 py-3 rounded-2xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 font-semibold text-sm cursor-pointer"
                    >
                      All Maths Units
                    </button>
                  </div>
                </div>
              </div>
            </div>
            );
          })()}
        </section>
      )}

      {/* ==================== ENGLISH PORTAL (FULL SCREEN) ==================== */}
      {screen === 'english' && isVisibleInChooser('english') && (
        <section className="min-h-screen w-full english-bg animate-gradient-slow p-3 sm:p-6 pb-24">
          <div className="w-full space-y-6 animate-fade-up">
            <header className="glass-panel rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-300/35 flex items-center justify-center shadow-lg shrink-0">
                  <BookOpen className="w-7 h-7 text-amber-200" />
                </div>
                <div>
                  <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-300/20 text-amber-200 mb-1">
                    English Portal
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    English Chapters
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setScreen(isAdminSession ? 'admin' : 'chooser')}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{isAdminSession ? 'Back to Admin' : 'Subjects'}</span>
                </button>
                {isAdminSession && (
                  <button
                    type="button"
                    onClick={() => setScreen('chooser')}
                    className="px-4 py-2.5 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Subjects</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLock}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </header>

            {visibleEnglishChapters.length === 0 ? (
              <div className="glass-card rounded-3xl p-10 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/35 flex items-center justify-center mx-auto">
                  <BookOpen className="w-6 h-6 text-amber-200" />
                </div>
                <h2 className="font-display text-xl font-bold text-white">No Chapters Available</h2>
                <p className="text-sm text-white/75">
                  All English chapters are currently hidden by the administrator.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {visibleEnglishChapters.map((chapter, idx) => {
                  const theme = CHAPTER_BOX_THEMES[idx % CHAPTER_BOX_THEMES.length];
                  const hasPdf = (chapter.photos?.length || 0) > 0;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() => handleOpenChapter(chapter.id)}
                      className="group text-left glass-card rounded-3xl p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[200px]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${theme.pill}`}
                        >
                          {chapter.tag || chapter.chapterLabel}
                        </span>
                        <span className="text-xs font-semibold text-white/75 tabular-nums">
                          {hasPdf
                            ? `${chapter.photos!.length} ${chapter.photos!.length === 1 ? 'PDF Page' : 'PDF Pages'}`
                            : `${chapter.wordMeanings.length} ${chapter.wordMeanings.length === 1 ? 'Word' : 'Words'} • ${chapter.phrases?.length || 0} ${(chapter.phrases?.length || 0) === 1 ? 'Phrase' : 'Phrases'}`}
                        </span>
                      </div>

                      <div className="my-4">
                        <h2 className="font-display text-xl font-extrabold text-white group-hover:text-amber-200 transition-colors">
                          {chapter.title}
                        </h2>
                        {chapter.summary && (
                          <p className="text-sm text-white/80 mt-1.5 line-clamp-2">{chapter.summary}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs font-bold">
                        <span className="text-amber-200 truncate">
                          {hasPdf ? chapter.pdfName?.trim() || 'PDF Document' : ''}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-200 group-hover:translate-x-1 transition-transform shrink-0">
                          <span>{hasPdf ? 'Open PDF' : 'Open Chapter'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full-screen English Chapter PDF or Notes Modal */}
          {activeChapter && !showWordMeaning && !showPhrases && (
            (activeChapter.photos?.length || 0) > 0 ? (
              <MathsPdfPhotoViewer
                unitLabel={activeChapter.tag || activeChapter.chapterLabel}
                unitTitle={activeChapter.title}
                pdfName={activeChapter.pdfName}
                photos={activeChapter.photos!}
                isLoadingPhotos={loadingMediaKey === `english:${activeChapter.id}`}
                defaultFullscreen
                onCloseFullscreen={() => setOpenChapterId(null)}
                extraHeaderActions={[
                  ...(activeChapter.phrases?.some((p) => p.phrase.trim() || p.meaning.trim())
                    ? [
                        {
                          label: `Phrase (${
                            activeChapter.phrases.filter(
                              (p) => p.phrase.trim() || p.meaning.trim()
                            ).length
                          })`,
                          onClick: () => {
                            setShowWordMeaning(false);
                            setShowPhrases(true);
                          },
                        },
                      ]
                    : []),
                  ...(activeChapter.wordMeanings.some((w) => w.word.trim() || w.meaning.trim())
                    ? [
                        {
                          label: `Word Meaning (${
                            activeChapter.wordMeanings.filter(
                              (w) => w.word.trim() || w.meaning.trim()
                            ).length
                          })`,
                          onClick: () => {
                            setShowPhrases(false);
                            setShowWordMeaning(true);
                          },
                        },
                      ]
                    : []),
                ]}
              />
            ) : (
            <div className="fixed inset-0 z-40 w-full h-full english-bg animate-gradient-slow">
              <div className="pointer-events-none absolute inset-0 bg-slate-950/45" />
              <div className="relative z-10 w-full h-full overflow-y-auto">
                <div className="w-full min-h-full p-5 sm:p-8 flex flex-col justify-between gap-6 animate-fade-up">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-amber-300/20 text-amber-200">
                      {activeChapter.tag || activeChapter.chapterLabel}
                    </span>
                    <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white">
                      {activeChapter.title}
                    </h2>
                    {activeChapter.summary && (
                      <p className="text-sm sm:text-base text-white/80">{activeChapter.summary}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenChapterId(null)}
                    aria-label="Close chapter"
                    className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 rounded-2xl bg-slate-950/55 border border-white/15 p-5 sm:p-7">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 mb-3">
                    Chapter Notes
                  </h3>
                  <div className="text-base sm:text-lg text-white/90 whitespace-pre-line leading-relaxed">
                    {activeChapter.notes || 'No PDF or notes added for this chapter yet.'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpenChapterId(null)}
                    className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Chapters</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowWordMeaning(false);
                        setShowPhrases(true);
                      }}
                      className="px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 text-slate-950 font-display font-extrabold text-sm shadow-xl hover:brightness-105 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Phrase ({activeChapter.phrases?.length || 0})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowPhrases(false);
                        setShowWordMeaning(true);
                      }}
                      className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 text-slate-950 font-display font-extrabold text-sm shadow-xl hover:brightness-105 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>Word Meaning ({activeChapter.wordMeanings.length})</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
            )
          )}

          {/* Full-screen Word Meaning Modal */}
          {activeChapter && showWordMeaning && (
            <div className="fixed inset-0 z-40 w-full h-full english-bg animate-gradient-slow">
              <div className="pointer-events-none absolute inset-0 bg-slate-950/45" />
              <div className="relative z-10 w-full h-full overflow-y-auto">
                <div className="w-full min-h-full p-5 sm:p-8 flex flex-col justify-between gap-6 animate-fade-up">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-amber-300/20 text-amber-200 mb-2">
                      Word Meanings • {activeChapter.chapterLabel}
                    </span>
                    <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white">
                      {activeChapter.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowWordMeaning(false)}
                    aria-label="Close Word Meanings"
                    className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1">
                  {activeChapter.wordMeanings.length === 0 ? (
                    <div className="rounded-2xl bg-slate-950/50 border border-white/15 p-8 text-center text-base text-white/75">
                      No word meanings added for this chapter yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {activeChapter.wordMeanings.map((wm, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl bg-slate-950/55 border border-white/15 p-5 space-y-2"
                        >
                          <span className="font-display text-xl font-extrabold text-amber-200 block">
                            {wm.word || 'Word'}
                          </span>
                          <p className="text-sm sm:text-base text-white/90 leading-relaxed">
                            {wm.meaning || 'No meaning provided.'}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowWordMeaning(false)}
                    className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Chapter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenChapterId(null)}
                    className="px-5 py-3 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-100 font-semibold text-sm cursor-pointer"
                  >
                    All Chapters
                  </button>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Full-screen Phrases Modal */}
          {activeChapter && showPhrases && (
            <div className="fixed inset-0 z-40 w-full h-full english-bg animate-gradient-slow">
              <div className="pointer-events-none absolute inset-0 bg-slate-950/45" />
              <div className="relative z-10 w-full h-full overflow-y-auto">
                <div className="w-full min-h-full p-5 sm:p-8 flex flex-col justify-between gap-6 animate-fade-up">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-cyan-400/20 text-cyan-200 mb-2">
                      Chapter Phrases • {activeChapter.chapterLabel}
                    </span>
                    <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white">
                      {activeChapter.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPhrases(false)}
                    aria-label="Close Phrases"
                    className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1">
                  {!activeChapter.phrases || activeChapter.phrases.length === 0 ? (
                    <div className="rounded-2xl bg-slate-950/50 border border-white/15 p-8 text-center text-base text-white/75">
                      No phrases added for this chapter yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {activeChapter.phrases.map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl bg-slate-950/55 border border-white/15 p-5 space-y-2"
                        >
                          <span className="font-display text-xl font-extrabold text-cyan-200 block">
                            {item.phrase || 'Phrase'}
                          </span>
                          <p className="text-sm sm:text-base text-white/90 leading-relaxed">
                            {item.meaning || 'No meaning provided.'}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPhrases(false)}
                    className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Chapter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenChapterId(null)}
                    className="px-5 py-3 rounded-2xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 font-semibold text-sm cursor-pointer"
                  >
                    All Chapters
                  </button>
                </div>
              </div>
            </div>
          </div>
          )}
        </section>
      )}

      {/* ==================== ADAB PORTAL (FULL SCREEN) ==================== */}
      {screen === 'adab' && isVisibleInChooser('adab') && (
        <section className="min-h-screen w-full admin-bg animate-gradient-slow p-3 sm:p-6 pb-24">
          <div className="w-full space-y-6 animate-fade-up">
            <header className="glass-panel rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center shadow-lg shrink-0">
                  <Award className="w-7 h-7 text-emerald-200" />
                </div>
                <div>
                  <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-400/20 text-emerald-200 mb-1">
                    Adab Portal
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Adab Chapters
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setScreen(isAdminSession ? 'admin' : 'chooser')}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{isAdminSession ? 'Back to Admin' : 'Subjects'}</span>
                </button>
                {isAdminSession && (
                  <button
                    type="button"
                    onClick={() => setScreen('chooser')}
                    className="px-4 py-2.5 rounded-2xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/35 text-emerald-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Subjects</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLock}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </header>

            {visibleAdabChapters.length === 0 ? (
              <div className="glass-card rounded-3xl p-10 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center mx-auto">
                  <Award className="w-6 h-6 text-emerald-200" />
                </div>
                <h2 className="font-display text-xl font-bold text-white">No Adab Chapters Available</h2>
                <p className="text-sm text-white/75">
                  Visible chapters added by the administrator in the Adab tab will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {visibleAdabChapters.map((chapter, idx) => {
                  const theme = CHAPTER_BOX_THEMES[idx % CHAPTER_BOX_THEMES.length];
                  const pageCount = chapter.photos.length;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() => handleOpenAdabChapter(chapter.id)}
                      className="group text-left glass-card rounded-3xl p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[200px]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${theme.pill}`}
                        >
                          {chapter.chapterLabel || `Chapter ${chapter.chapterNumber}`}
                        </span>
                        <span className="text-xs font-bold text-emerald-200 tabular-nums">
                          {pageCount} {pageCount === 1 ? 'PDF Page' : 'PDF Pages'}
                        </span>
                      </div>

                      <div className="my-4">
                        <h2 className="font-display text-xl font-extrabold text-white group-hover:text-emerald-200 transition-colors">
                          {chapter.title}
                        </h2>
                        {chapter.summary && (
                          <p className="text-sm text-white/80 mt-1.5 line-clamp-2">{chapter.summary}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs font-bold">
                        <span className="text-emerald-200 truncate">
                          {chapter.pdfName?.trim() || 'PDF Document'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-white group-hover:translate-x-1 transition-transform shrink-0">
                          <span>Open PDF</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full-screen Adab Chapter PDF Viewer */}
          {activeAdabChapter && (
            activeAdabChapter.photos.length > 0 ? (
              <MathsPdfPhotoViewer
                unitLabel={activeAdabChapter.chapterLabel || `Chapter ${activeAdabChapter.chapterNumber}`}
                unitTitle={activeAdabChapter.title}
                pdfName={activeAdabChapter.pdfName}
                photos={activeAdabChapter.photos}
                isLoadingPhotos={loadingMediaKey === `adab:${activeAdabChapter.id}`}
                defaultFullscreen
                onCloseFullscreen={() => setOpenAdabChapterId(null)}
              />
            ) : (
              <div className="fixed inset-0 z-50 w-screen h-[100dvh] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-6">
                <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-white/15 p-8 text-center space-y-4 shadow-2xl">
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase bg-emerald-400/20 text-emerald-200">
                    {activeAdabChapter.chapterLabel || `Chapter ${activeAdabChapter.chapterNumber}`}
                  </span>
                  <h2 className="font-display text-2xl font-extrabold text-white">
                    {activeAdabChapter.title}
                  </h2>
                  <p className="text-sm text-white/75">
                    No pages have been uploaded to this chapter yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpenAdabChapterId(null)}
                    className="w-full py-3 rounded-2xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/35 text-emerald-100 font-semibold text-sm cursor-pointer"
                  >
                    Back to Adab Chapters
                  </button>
                </div>
              </div>
            )
          )}
        </section>
      )}

      {/* ==================== CUSTOM SUBJECT PORTAL (FULL SCREEN) ==================== */}
      {screen === 'custom' && activeCustomSubject && isVisibleInChooser(activeCustomSubject.id) && (() => {
        const isScienceSubject =
          activeCustomSubject.id === 'subj-science' ||
          activeCustomSubject.name.trim().toLowerCase() === 'science';
        return (
        <section className="min-h-screen w-full admin-bg animate-gradient-slow p-3 sm:p-6 pb-24">
          <div className="w-full space-y-6 animate-fade-up">
            <header className="glass-panel rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
              <div className="flex items-center gap-4">
                <div
                  className={`w-14 h-14 rounded-2xl border flex items-center justify-center shadow-lg shrink-0 ${
                    isScienceSubject
                      ? 'bg-teal-400/20 border-teal-300/35'
                      : 'bg-fuchsia-400/20 border-fuchsia-300/35'
                  }`}
                >
                  {isScienceSubject ? (
                    <FlaskConical className="w-7 h-7 text-teal-200" />
                  ) : (
                    <Layers className="w-7 h-7 text-fuchsia-200" />
                  )}
                </div>
                <div>
                  <span
                    className={`inline-block px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider mb-1 ${
                      isScienceSubject
                        ? 'bg-teal-400/20 text-teal-200'
                        : 'bg-fuchsia-400/20 text-fuchsia-200'
                    }`}
                  >
                    Subject Portal
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    {activeCustomSubject.name}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setScreen(isAdminSession ? 'admin' : 'chooser')}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{isAdminSession ? 'Back to Admin' : 'Subjects'}</span>
                </button>
                {isAdminSession && (
                  <button
                    type="button"
                    onClick={() => setScreen('chooser')}
                    className={`px-4 py-2.5 rounded-2xl border font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95 ${
                      isScienceSubject
                        ? 'bg-teal-400/20 hover:bg-teal-400/30 border-teal-300/35 text-teal-100'
                        : 'bg-fuchsia-400/20 hover:bg-fuchsia-400/30 border-fuchsia-300/35 text-fuchsia-100'
                    }`}
                  >
                    {isScienceSubject ? (
                      <FlaskConical className="w-4 h-4" />
                    ) : (
                      <Layers className="w-4 h-4" />
                    )}
                    <span>Subjects</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLock}
                  className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </header>

            {visibleCustomSections.length === 0 ? (
              <div className="glass-card rounded-3xl p-10 text-center space-y-2">
                <div
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto ${
                    isScienceSubject
                      ? 'bg-teal-400/20 border-teal-300/35'
                      : 'bg-fuchsia-400/20 border-fuchsia-300/35'
                  }`}
                >
                  {isScienceSubject ? (
                    <FlaskConical className="w-6 h-6 text-teal-200" />
                  ) : (
                    <Layers className="w-6 h-6 text-fuchsia-200" />
                  )}
                </div>
                <h2 className="font-display text-xl font-bold text-white">No Chapters Available</h2>
                <p className="text-sm text-white/75">
                  All chapters in {activeCustomSubject.name} are currently hidden by the administrator.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {visibleCustomSections.map((sec, idx) => {
                  const hasPdf = (sec.photos?.length || 0) > 0;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => handleOpenCustomSection(activeCustomSubject.id, sec.id)}
                      className="group text-left glass-card rounded-3xl p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[190px]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-fuchsia-400/20 text-fuchsia-200">
                            {sec.label || `Chapter ${idx + 1}`}
                          </span>
                          {hasPdf && (
                            <span className="text-xs font-bold text-fuchsia-200 tabular-nums">
                              {sec.photos!.length} {sec.photos!.length === 1 ? 'PDF Page' : 'PDF Pages'}
                            </span>
                          )}
                        </div>
                        <h2 className="font-display text-xl font-extrabold text-white group-hover:text-fuchsia-200 transition-colors">
                          {sec.title || sec.pdfName || sec.label || `Chapter ${idx + 1}`}
                        </h2>
                        {sec.summary && (
                          <p className="text-sm text-white/80 mt-1.5 line-clamp-2">{sec.summary}</p>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-3 mt-4 border-t border-white/15 text-xs font-bold">
                        <span className="text-fuchsia-200 truncate">
                          {hasPdf ? sec.pdfName?.trim() || 'PDF Document' : ''}
                        </span>
                        <span className="inline-flex items-center gap-1 text-fuchsia-200 group-hover:translate-x-1 transition-transform shrink-0">
                          <span>{hasPdf ? 'Open PDF' : 'Open Chapter'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {activeCustomSection && (
            (activeCustomSection.photos?.length || 0) > 0 ? (
              <MathsPdfPhotoViewer
                unitLabel={activeCustomSection.label || activeCustomSubject.name}
                unitTitle={activeCustomSection.title}
                pdfName={activeCustomSection.pdfName}
                photos={activeCustomSection.photos!}
                isLoadingPhotos={
                  loadingMediaKey === `custom:${activeCustomSubject.id}:${activeCustomSection.id}`
                }
                defaultFullscreen
                onCloseFullscreen={() => setOpenCustomSectionId(null)}
              />
            ) : (
            <div className="fixed inset-0 z-40 w-full h-full admin-bg animate-gradient-slow">
              <div className="pointer-events-none absolute inset-0 bg-slate-950/45" />
              <div className="relative z-10 w-full h-full overflow-y-auto">
                <div className="w-full min-h-full p-5 sm:p-8 flex flex-col justify-between gap-6 animate-fade-up">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-fuchsia-400/20 text-fuchsia-200">
                      {activeCustomSubject.name} • {activeCustomSection.label}
                    </span>
                    <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white">
                      {activeCustomSection.title}
                    </h2>
                    {activeCustomSection.summary && (
                      <p className="text-sm sm:text-base text-white/80">
                        {activeCustomSection.summary}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenCustomSectionId(null)}
                    aria-label="Close chapter"
                    className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 rounded-2xl bg-slate-950/55 border border-white/15 p-5 sm:p-7">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-fuchsia-200 mb-3">
                    Chapter Notes
                  </h3>
                  <div className="text-base sm:text-lg text-white/90 whitespace-pre-line leading-relaxed">
                    {activeCustomSection.notes || 'No PDF or notes added for this chapter yet.'}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setOpenCustomSectionId(null)}
                    className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Chapters</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
            )
          )}
        </section>
        );
      })()}

      {/* ==================== OUT OF SYLLABUS HUB + PORTALS (FULL SCREEN) ==================== */}
      {screen === 'out-of-syllabus' &&
        isVisibleInChooser('out-of-syllabus') &&
        outOfSyllabusView === 'hub' && (
          <section className="min-h-screen w-full admin-bg animate-gradient-slow p-3 sm:p-6 pb-24">
            <div className="w-full space-y-6 animate-fade-up">
              <header className="glass-panel rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-cyan-400/20 border border-cyan-300/35 flex items-center justify-center shadow-lg shrink-0">
                    <Compass className="w-7 h-7 text-cyan-200" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-cyan-400/20 text-cyan-200">
                        OUT OF SYLLABUS
                      </span>
                      {liveAdmissionSession && (
                        <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                          <Award className="w-3.5 h-3.5 text-amber-300" />
                          <span>MIND YOU LOGIC Marks: {liveAdmissionSession.kusruthiMarks || 0}</span>
                        </span>
                      )}
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                      Out of Syllabus Boxes
                    </h1>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setScreen(isAdminSession ? 'admin' : 'chooser')}
                    className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{isAdminSession ? 'Back to Admin' : 'Subjects'}</span>
                  </button>
                  {isAdminSession && (
                    <button
                      type="button"
                      onClick={() => setScreen('chooser')}
                      className="px-4 py-2.5 rounded-2xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Layers className="w-4 h-4" />
                      <span>Subjects</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLock}
                    className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Lock</span>
                  </button>
                </div>
              </header>

              {portalData.hiddenSubjects.englishCourse &&
              portalData.hiddenSubjects.kusruthiQuestions ? (
                <div className="glass-card rounded-3xl p-10 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-cyan-400/20 border border-cyan-300/35 flex items-center justify-center mx-auto">
                    <Compass className="w-6 h-6 text-cyan-200" />
                  </div>
                  <h2 className="font-display text-xl font-bold text-white">
                    No Out of Syllabus Boxes Available
                  </h2>
                  <p className="text-sm text-white/75">
                    All boxes inside OUT OF SYLLABUS are currently hidden by the administrator.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {!portalData.hiddenSubjects.englishCourse && (
                    <button
                      type="button"
                      onClick={() => setOutOfSyllabusView('english-course')}
                      className="group text-left glass-card rounded-3xl p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[200px]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-sky-400/20 border border-sky-300/35 flex items-center justify-center shadow-lg shrink-0">
                          <BookOpen className="w-6 h-6 text-sky-200" />
                        </div>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-300/20 text-sky-200">
                          With Pictures
                        </span>
                      </div>
                      <div className="mt-5">
                        <h2 className="font-display text-2xl font-extrabold text-white">
                          Learn English
                        </h2>
                        <p className="text-sm text-white/80 mt-1">
                          Duolingo പോലെ ചിത്രങ്ങളിലൂടെ A–Z മുതൽ ഇംഗ്ലണ്ടുകാരനെ പോലെ ഇംഗ്ലീഷ് സംസാരിക്കാൻ കളിച്ച് പഠിക്കാം.
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-sky-200 group-hover:translate-x-1 transition-transform">
                        <span>Start Learning English</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  )}

                  {!portalData.hiddenSubjects.kusruthiQuestions && (
                    <button
                      type="button"
                      onClick={() => setOutOfSyllabusView('kusruthi')}
                      className="group text-left glass-card rounded-3xl p-6 shadow-xl hover:bg-white/20 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between min-h-[200px]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/35 flex items-center justify-center shadow-lg shrink-0">
                          <Brain className="w-6 h-6 text-amber-200" />
                        </div>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-300/20 text-amber-200">
                          മലയാളം
                        </span>
                      </div>
                      <div className="mt-5">
                        <h2 className="font-display text-2xl font-extrabold text-white">
                          MIND YOU LOGIC
                        </h2>
                        <p className="text-sm text-white/80 mt-1">
                          മലയാളത്തിലെ രസകരമായ ചോദ്യങ്ങൾ — 1 question per student. Correct answer earns +1 mark!
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                        <span>Open MIND YOU LOGIC</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

      {screen === 'out-of-syllabus' &&
        isVisibleInChooser('out-of-syllabus') &&
        !portalData.hiddenSubjects.englishCourse &&
        outOfSyllabusView === 'english-course' && (
          <EnglishWithPicturesPortal
            authToken={authToken}
            studentName={liveAdmissionSession?.studentName || (isAdminSession ? 'Admin' : 'Student')}
            isAdminSession={isAdminSession}
            onBackToHub={() => setOutOfSyllabusView('hub')}
            onBackToChooser={() => setScreen('chooser')}
            onOpenAdminPanel={() => setScreen('admin')}
            onLock={handleLock}
          />
        )}

      {screen === 'out-of-syllabus' &&
        isVisibleInChooser('out-of-syllabus') &&
        !portalData.hiddenSubjects.kusruthiQuestions &&
        outOfSyllabusView === 'kusruthi' && (
          <KusruthiQuestionsPortal
            authToken={authToken}
            studentName={liveAdmissionSession?.studentName || (isAdminSession ? 'Admin' : 'Student')}
            admissionNo={liveAdmissionSession?.admissionNo || ''}
            isAdminSession={isAdminSession}
            initialMarks={liveAdmissionSession?.kusruthiMarks || 0}
            onUpdateMarks={(nextMarks) => {
              const targetAdm = liveAdmissionSession?.admissionNo?.trim().toLowerCase();
              if (!targetAdm) return;
              setActiveAdmissionSession((prev) =>
                prev ? { ...prev, kusruthiMarks: nextMarks } : prev
              );
              setPortalData((prev) => ({
                ...prev,
                admissionNumbers: prev.admissionNumbers.map((item) =>
                  item.admissionNo.trim().toLowerCase() === targetAdm
                    ? { ...item, kusruthiMarks: nextMarks }
                    : item
                ),
              }));
            }}
            onBackToHub={() => setOutOfSyllabusView('hub')}
            onBackToChooser={() => setScreen('chooser')}
            onOpenAdminPanel={() => setScreen('admin')}
            onLock={handleLock}
            onUnauthorized={handleLock}
          />
        )}

      {/* ==================== CORNER MINI MESSAGE BOX (STUDENT SESSION) ==================== */}
      {showStudentMessageCorner && (
        <button
          type="button"
          onClick={() => {
            setStudentMsgError('');
            setStudentMsgSuccess('');
            setShowFullMessages(true);
          }}
          className="fixed bottom-4 right-4 z-30 max-w-xs w-[calc(100%-2rem)] sm:w-80 text-left glass-panel rounded-2xl p-3.5 shadow-2xl border border-amber-300/30 hover:bg-slate-900/80 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
              <span>Messages</span>
            </span>
            <div className="flex items-center gap-1">
              {canStudentMessageAdmin && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400/20 text-emerald-200">
                  Msg Admin
                </span>
              )}
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-300/20 text-amber-200">
                {visibleStudentMessages.length}
              </span>
            </div>
          </div>
          {visibleStudentMessages.length === 0 ? (
            <p className="text-xs text-white/75">
              {canStudentMessageAdmin
                ? 'Tap to message Admin or view notices.'
                : 'No admin messages yet. Tap to view.'}
            </p>
          ) : (
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-white truncate flex-1">
                  {visibleStudentMessages[0].title}
                </p>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    visibleStudentMessages[0].audience === 'own'
                      ? 'bg-amber-300/25 text-amber-200'
                      : 'bg-cyan-400/20 text-cyan-200'
                  }`}
                >
                  {visibleStudentMessages[0].audience === 'own' ? 'Your Own' : 'To All'}
                </span>
              </div>
              <p className="text-xs text-white/80 line-clamp-2">
                {visibleStudentMessages[0].body}
              </p>
            </div>
          )}
        </button>
      )}

      {/* ==================== FULL-SCREEN MESSAGES MODAL ==================== */}
      {showFullMessages && (
        <div className="fixed inset-0 z-50 w-full h-full bg-slate-950/95 backdrop-blur-xl">
          <div className="relative z-10 w-full h-full overflow-y-auto">
            <div className="w-full min-h-full p-5 sm:p-8 flex flex-col justify-between gap-6 animate-fade-up">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full overflow-hidden shadow-md ring-2 ring-white/35 shrink-0">
                  <img
                    src={siteConfig.loginLogoUrl}
                    alt={siteConfig.portalName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                    Message Center
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Messages &amp; Admin Contact
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFullMessages(false)}
                aria-label="Close messages"
                className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-y-auto">
              {/* Messages from Admin */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-extrabold text-white">
                    From Admin
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-300/20 text-amber-200">
                    {visibleStudentMessages.length}
                  </span>
                </div>

                {visibleStudentMessages.length === 0 ? (
                  <div className="rounded-2xl bg-slate-950/50 border border-white/15 p-8 text-center text-base text-white/75">
                    No messages from the administrator yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {visibleStudentMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-2xl bg-slate-950/60 border border-white/15 p-5 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-display font-bold text-lg text-amber-200">
                              {msg.title}
                            </h4>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                msg.audience === 'own'
                                  ? 'bg-amber-300/20 text-amber-200 border border-amber-300/30'
                                  : 'bg-cyan-400/20 text-cyan-200 border border-cyan-300/30'
                              }`}
                            >
                              {msg.audience === 'own'
                                ? `Your Own (${msg.targetAdmissionNo})`
                                : 'To All'}
                            </span>
                          </div>
                          <span className="text-xs text-white/60">{msg.time}</span>
                        </div>
                        <p className="text-sm sm:text-base text-white/90 whitespace-pre-line leading-relaxed">
                          {msg.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Student Message to Admin Only */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-slate-950/60 border border-white/20 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-extrabold text-white">
                        Send Message to Admin
                      </h3>
                      <p className="text-xs text-white/70">
                        You can send messages to Admin only.
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase bg-cyan-400/20 text-cyan-200 border border-cyan-300/30">
                      To: Admin Only
                    </span>
                  </div>

                  {canStudentMessageAdmin ? (
                    <form onSubmit={handleSendStudentMessageToAdmin} className="space-y-3" noValidate>
                      <div>
                        <label
                          htmlFor="studentMsgTitleInput"
                          className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1"
                        >
                          Subject / Title (Optional)
                        </label>
                        <input
                          id="studentMsgTitleInput"
                          type="text"
                          value={studentMsgTitle}
                          onChange={(e) => {
                            setStudentMsgTitle(e.target.value);
                            if (studentMsgSuccess) setStudentMsgSuccess('');
                          }}
                          placeholder="e.g., Doubt in Chapter 2"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-300"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="studentMsgBodyInput"
                          className="block text-xs font-semibold uppercase tracking-wider text-white/85 mb-1"
                        >
                          Message to Admin
                        </label>
                        <textarea
                          id="studentMsgBodyInput"
                          rows={4}
                          value={studentMsgBody}
                          onChange={(e) => {
                            setStudentMsgBody(e.target.value);
                            if (studentMsgError) setStudentMsgError('');
                            if (studentMsgSuccess) setStudentMsgSuccess('');
                          }}
                          placeholder="Write your message for Admin..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
                        />
                      </div>

                      {studentMsgError && (
                        <div className="text-xs font-semibold text-rose-200 bg-rose-500/25 border border-rose-300/30 px-3 py-2 rounded-xl">
                          {studentMsgError}
                        </div>
                      )}

                      {studentMsgSuccess && (
                        <div className="text-xs font-semibold text-emerald-200 bg-emerald-500/25 border border-emerald-300/30 px-3 py-2 rounded-xl flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{studentMsgSuccess}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSendingStudentMsg}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-extrabold text-sm shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-4 h-4" />
                        <span>{isSendingStudentMsg ? 'Sending...' : 'Send to Admin'}</span>
                      </button>
                    </form>
                  ) : (
                    <div className="rounded-2xl bg-amber-400/10 border border-amber-300/30 p-4 flex items-start gap-3">
                      <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-amber-200">
                          Messaging Locked
                        </p>
                        <p className="text-xs text-white/80 leading-relaxed">
                          You can send messages to Admin only after Admin enables Allow for your Admission No ({liveAdmissionSession?.admissionNo}).
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Own Sent Messages to Admin */}
                {myStudentMessages.length > 0 && (
                  <div className="rounded-2xl bg-slate-950/60 border border-white/15 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                        Your Messages Sent to Admin
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-200">
                        {myStudentMessages.length}
                      </span>
                    </div>
                    <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                      {myStudentMessages.map((sm) => (
                        <div
                          key={sm.id}
                          className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-xs text-white truncate">
                              {sm.title}
                            </span>
                            <span className="text-[10px] text-white/55 shrink-0">{sm.time}</span>
                          </div>
                          <p className="text-xs text-white/85 whitespace-pre-line">{sm.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowFullMessages(false)}
                className="px-6 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
      )}

      {siteConfig.showProfileMenu &&
        !activeUnit &&
        !activeChapter &&
        !activeAdabChapter &&
        !activeCustomSection &&
        !showFullMessages && (
          <ProfileCornerMenu
            isAdmin={isAdminSession}
            displayName={isAdminSession ? portalData.adminProfile?.displayName || 'Admin' : undefined}
            studentName={liveAdmissionSession?.studentName}
            admissionNo={liveAdmissionSession?.admissionNo}
            subtitle={
              isAdminSession
                ? portalData.adminProfile?.roleTitle || 'Administrator'
                : liveAdmissionSession?.className
            }
            phone={
              isAdminSession
                ? portalData.adminProfile?.phone
                : liveAdmissionSession?.phone
            }
            bio={
              isAdminSession
                ? portalData.adminProfile?.bio
                : liveAdmissionSession?.bio
            }
            profilePhoto={
              isAdminSession
                ? portalData.adminProfile?.profilePhoto
                : liveAdmissionSession?.profilePhoto
            }
            kusruthiMarks={liveAdmissionSession?.kusruthiMarks || 0}
            shiftForCalculator={screen === 'maths' && showMiniCalc}
            onEditProfile={() => setAccountModalTab('profile')}
            onChangePassword={() => setAccountModalTab('password')}
            onOpenAdminPanel={isAdminSession ? () => setScreen('admin') : undefined}
            onSwitchLogin={handleLock}
            onLogout={handleLock}
          />
        )}

      <ProfileAccountModal
        isOpen={accountModalTab !== null}
        initialTab={accountModalTab || 'profile'}
        isAdmin={isAdminSession}
        admissionNo={liveAdmissionSession?.admissionNo}
        initialName={
          isAdminSession
            ? portalData.adminProfile?.displayName || 'Admin'
            : liveAdmissionSession?.studentName || ''
        }
        initialSubtitle={
          isAdminSession
            ? portalData.adminProfile?.roleTitle || 'Administrator'
            : liveAdmissionSession?.className || ''
        }
        initialPhone={
          isAdminSession
            ? portalData.adminProfile?.phone || ''
            : liveAdmissionSession?.phone || ''
        }
        initialBio={
          isAdminSession
            ? portalData.adminProfile?.bio || ''
            : liveAdmissionSession?.bio || ''
        }
        initialPhoto={
          isAdminSession
            ? portalData.adminProfile?.profilePhoto || ''
            : liveAdmissionSession?.profilePhoto || ''
        }
        onClose={() => setAccountModalTab(null)}
        onSaveProfile={handleSaveOwnProfile}
        onSavePassword={handleSaveOwnPassword}
      />
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-300/40 backdrop-blur-md text-amber-200 text-xs font-bold flex items-center gap-1.5 shadow-lg pointer-events-none">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline Mode</span>
        </div>
      )}
    </div>
  );
}
