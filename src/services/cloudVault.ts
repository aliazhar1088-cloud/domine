import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';
import { compareAdmissionNumbers } from '../data/portalStorage';
import type { PortalData, SiteCustomization } from '../types/portal';

export interface CloudVaultRecord {
  id: string;
  fields: Record<string, unknown>;
}

export interface CloudVaultCollectionGroup {
  collectionName: string;
  label: string;
  records: CloudVaultRecord[];
}

export interface CloudVaultAuthState {
  ready: boolean;
  connectedEmail: string;
  uid: string;
  isVerified: boolean;
}

export interface CloudVaultCredentials {
  adminKey?: string;
  passwordsByAdmission?: Record<string, string>;
}

export const CLOUD_VAULT_COLLECTIONS: Array<{ name: string; label: string }> = [
  { name: 'portal_settings', label: 'Portal Settings & Studio' },
  { name: 'portal_admissions', label: 'Admission Records & Profiles' },
  { name: 'maths_units', label: 'Maths Units' },
  { name: 'english_chapters', label: 'English Chapters' },
  { name: 'adab_chapters', label: 'Adab Chapters' },
  { name: 'custom_subjects', label: 'Custom Subjects' },
  { name: 'admin_messages', label: 'Admin Messages' },
  { name: 'student_messages', label: 'Student Messages' },
  { name: 'kusruthi_questions', label: 'MIND YOU LOGIC Questions' },
];

function safeDocId(raw: string, fallbackPrefix: string, index: number): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  const base = cleaned || `${fallbackPrefix}_${index + 1}`;
  return base.slice(0, 128);
}

function clampStr(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.slice(0, maxLen);
}

function buildCompactSiteCustomizationSummary(site: SiteCustomization | undefined): string {
  if (!site) return '{}';
  const compact = {
    ...site,
    loginLogoUrl: site.loginLogoUrl.startsWith('data:')
      ? `[embedded-image:${site.loginLogoUrl.length}chars]`
      : site.loginLogoUrl,
    loginBgUrl: site.loginBgUrl.startsWith('data:')
      ? `[embedded-image:${site.loginBgUrl.length}chars]`
      : site.loginBgUrl,
    siteBgUrl: site.siteBgUrl.startsWith('data:')
      ? `[embedded-image:${site.siteBgUrl.length}chars]`
      : site.siteBgUrl,
  };
  return clampStr(JSON.stringify(compact), 50000);
}

function sanitizeJsonValue(val: unknown): unknown {
  if (val instanceof Timestamp) {
    return val.toDate().toLocaleString();
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeJsonValue(item));
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = sanitizeJsonValue(v);
    }
    return out;
  }
  return val;
}

export function subscribeCloudAuth(
  callback: (state: CloudVaultAuthState) => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    callback({
      ready: true,
      connectedEmail: user?.email || '',
      uid: user?.uid || '',
      isVerified: Boolean(user && user.emailVerified),
    });
  });
}

export async function connectCloudVault(): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    if (!cred.user || !cred.user.emailVerified) {
      return { ok: false, error: 'Please complete verified account sign-in to access the database.' };
    }
    return { ok: true, email: cred.user.email || 'Authorized Admin' };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    if (rawMsg.includes('popup-closed-by-user')) {
      return { ok: false, error: 'Sign-in window was closed before completing verification.' };
    }
    if (rawMsg.includes('popup-blocked')) {
      return { ok: false, error: 'Browser blocked the sign-in popup. Please allow popups and try again.' };
    }
    return { ok: false, error: 'Could not open cloud verification session. Please try again.' };
  }
}

export async function disconnectCloudVault(): Promise<void> {
  await signOut(auth).catch(() => {});
}

async function syncCollectionMap(
  collectionName: string,
  docsToWrite: Array<{ id: string; payload: Record<string, unknown> }>,
  preserveIfEmptyFields: string[] = []
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;

  const colRef = collection(db, collectionName);
  let existingIds: string[] = [];
  const existingDataById = new Map<string, Record<string, unknown>>();
  try {
    const snap = await getDocs(query(colRef, limit(400)));
    existingIds = snap.docs.map((d) => {
      existingDataById.set(d.id, d.data() as Record<string, unknown>);
      return d.id;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }

  const nextIdSet = new Set<string>();
  for (const item of docsToWrite) {
    nextIdSet.add(item.id);
    const finalPayload: Record<string, unknown> = { ...item.payload };
    if (preserveIfEmptyFields.length > 0) {
      const prevData = existingDataById.get(item.id);
      if (prevData) {
        for (const fieldName of preserveIfEmptyFields) {
          const incomingVal = finalPayload[fieldName];
          const prevVal = prevData[fieldName];
          if (
            (typeof incomingVal !== 'string' || !incomingVal.trim()) &&
            typeof prevVal === 'string' &&
            prevVal.trim()
          ) {
            finalPayload[fieldName] = clampStr(prevVal, 128);
          }
        }
      }
    }
    const docPath = `${collectionName}/${item.id}`;
    try {
      await setDoc(doc(db, collectionName, item.id), finalPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }

  for (const oldId of existingIds) {
    if (!nextIdSet.has(oldId)) {
      const docPath = `${collectionName}/${oldId}`;
      try {
        await deleteDoc(doc(db, collectionName, oldId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    }
  }
}

export async function syncPortalDataToCloudVault(
  portalData: PortalData,
  credentials?: CloudVaultCredentials
): Promise<{ ok: true; totalSynced: number } | { ok: false; skipped?: boolean; error?: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, skipped: true };
  }

  try {
    const adminDocId = safeDocId(user.uid, 'admin', 0);
    await setDoc(doc(db, 'admins', adminDocId), {
      uid: adminDocId,
      email: clampStr(user.email || '', 200),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Primary allowlisted email handles authorization cleanly even if /admins upsert is skipped
  }

  try {
    const resolvedAdminKey = clampStr(
      credentials?.adminKey || portalData.adminKey || '',
      128
    );

    const settingsPayload: Record<string, unknown> = {
      id: 'main',
      displayName: clampStr(portalData.adminProfile?.displayName || 'Admin', 80),
      adminKey: resolvedAdminKey,
      roleTitle: clampStr(portalData.adminProfile?.roleTitle || 'Administrator', 60),
      phone: clampStr(portalData.adminProfile?.phone || '', 30),
      bio: clampStr(portalData.adminProfile?.bio || '', 240),
      profileUpdatedAt: clampStr(portalData.adminProfile?.profileUpdatedAt || '', 80),
      passwordUpdatedAt: clampStr(portalData.adminProfile?.passwordUpdatedAt || '', 80),
      hiddenSubjects: portalData.hiddenSubjects,
      siteCustomizationSummary: buildCompactSiteCustomizationSummary(portalData.siteCustomization),
      updatedAt: serverTimestamp(),
    };

    const mathsDocs = portalData.maths.map((u, idx) => {
      const id = safeDocId(u.id, 'unit', idx);
      return {
        id,
        payload: {
          id,
          order: idx,
          unitLabel: clampStr(u.unitLabel || '', 120),
          title: clampStr(u.title || '', 200),
          category: clampStr(u.category || 'Maths', 100),
          tag: clampStr(u.tag || '', 100),
          summary: clampStr(u.summary || '', 1000),
          notes: clampStr(u.notes || '', 50000),
          pdfName: clampStr(u.pdfName || '', 200),
          photoCount: Array.isArray(u.photos) ? u.photos.length : 0,
          questionCount: Array.isArray(u.figureItOutQuestions) ? u.figureItOutQuestions.length : 0,
          hidden: Boolean(u.hidden),
          updatedAt: serverTimestamp(),
        },
      };
    });

    const englishDocs = portalData.english.map((c, idx) => {
      const id = safeDocId(c.id, 'ch', idx);
      return {
        id,
        payload: {
          id,
          order: idx,
          chapterLabel: clampStr(c.chapterLabel || '', 120),
          title: clampStr(c.title || '', 200),
          tag: clampStr(c.tag || '', 100),
          summary: clampStr(c.summary || '', 1000),
          notes: clampStr(c.notes || '', 50000),
          pdfName: clampStr(c.pdfName || '', 200),
          photoCount: Array.isArray(c.photos) ? c.photos.length : 0,
          wordCount: Array.isArray(c.wordMeanings) ? c.wordMeanings.length : 0,
          phraseCount: Array.isArray(c.phrases) ? c.phrases.length : 0,
          hidden: Boolean(c.hidden),
          updatedAt: serverTimestamp(),
        },
      };
    });

    const adabDocs = portalData.adabChapters.map((ch, idx) => {
      const id = safeDocId(ch.id, 'adab', idx);
      return {
        id,
        payload: {
          id,
          order: idx,
          chapterNumber: Math.max(1, ch.chapterNumber || idx + 1),
          chapterLabel: clampStr(ch.chapterLabel || '', 120),
          title: clampStr(ch.title || '', 200),
          summary: clampStr(ch.summary || '', 1000),
          pdfName: clampStr(ch.pdfName || '', 200),
          pageCount: Array.isArray(ch.photos) ? ch.photos.length : 0,
          hidden: Boolean(ch.hidden),
          updatedAt: serverTimestamp(),
        },
      };
    });

    const customDocs = portalData.customSubjects.map((s, idx) => {
      const id = safeDocId(s.id, 'subj', idx);
      const compactSections = (s.sections || []).map((sec) => ({
        id: sec.id,
        label: sec.label,
        title: sec.title,
        summary: sec.summary,
        pdfName: sec.pdfName || '',
        pageCount: Array.isArray(sec.photos) ? sec.photos.length : 0,
        hidden: Boolean(sec.hidden),
      }));
      return {
        id,
        payload: {
          id,
          order: idx,
          name: clampStr(s.name || '', 160),
          sectionCount: Array.isArray(s.sections) ? s.sections.length : 0,
          sectionsSummary: clampStr(JSON.stringify(compactSections), 20000),
          updatedAt: serverTimestamp(),
        },
      };
    });

    const sortedAdmissions = [...portalData.admissionNumbers].sort((a, b) =>
      compareAdmissionNumbers(a.admissionNo, b.admissionNo)
    );

    const admissionDocs = sortedAdmissions.map((a, idx) => {
      const id = safeDocId(a.admissionNo, 'adm', idx);
      const resolvedPassword = clampStr(
        credentials?.passwordsByAdmission?.[a.admissionNo] ?? a.password ?? '',
        128
      );
      return {
        id,
        payload: {
          id,
          order: idx,
          admissionNo: clampStr(a.admissionNo || '', 80),
          password: resolvedPassword,
          studentName: clampStr(a.studentName || '', 100),
          className: clampStr(a.className || '', 80),
          phone: clampStr(a.phone || '', 40),
          bio: clampStr(a.bio || '', 300),
          profileUpdatedAt: clampStr(a.profileUpdatedAt || '', 80),
          passwordUpdatedAt: clampStr(a.passwordUpdatedAt || '', 80),
          allowMessage: Boolean(a.allowMessage),
          kusruthiMarks: Math.max(0, Number(a.kusruthiMarks || 0)),
          updatedAt: serverTimestamp(),
        },
      };
    });

    const adminMsgDocs = portalData.messages.map((m, idx) => {
      const id = safeDocId(m.id, 'msg', idx);
      return {
        id,
        payload: {
          id,
          order: idx,
          title: clampStr(m.title || '', 200),
          body: clampStr(m.body || '', 5000),
          time: clampStr(m.time || '', 80),
          audience: m.audience === 'own' ? 'own' : 'all',
          targetAdmissionNo: clampStr(m.targetAdmissionNo || '', 80),
          updatedAt: serverTimestamp(),
        },
      };
    });

    const studentMsgDocs = portalData.studentMessages.map((m, idx) => {
      const id = safeDocId(m.id, 'smsg', idx);
      return {
        id,
        payload: {
          id,
          order: idx,
          admissionNo: clampStr(m.admissionNo || '', 80),
          studentName: clampStr(m.studentName || '', 100),
          title: clampStr(m.title || '', 200),
          body: clampStr(m.body || '', 5000),
          time: clampStr(m.time || '', 80),
          updatedAt: serverTimestamp(),
        },
      };
    });

    const kusruthiDocs = portalData.kusruthiQuestions.map((q, idx) => {
      const id = safeDocId(q.id, 'kq', idx);
      return {
        id,
        payload: {
          id,
          order: idx,
          question: clampStr(q.question || '', 1000),
          expectedAnswer: clampStr(q.expectedAnswer || '', 500),
          assignedToAdmissionNo: clampStr(q.assignedToAdmissionNo || '', 80),
          status: q.status === 'correct' || q.status === 'wrong' ? q.status : 'active',
          submittedAnswer: clampStr(q.submittedAnswer || '', 600),
          answeredAt: clampStr(q.answeredAt || '', 80),
          createdAt: clampStr(q.createdAt || '', 80),
          updatedAt: serverTimestamp(),
        },
      };
    });

    await Promise.all([
      syncCollectionMap('portal_settings', [{ id: 'main', payload: settingsPayload }], ['adminKey']),
      syncCollectionMap('maths_units', mathsDocs),
      syncCollectionMap('english_chapters', englishDocs),
      syncCollectionMap('adab_chapters', adabDocs),
      syncCollectionMap('custom_subjects', customDocs),
      syncCollectionMap('portal_admissions', admissionDocs, ['password']),
      syncCollectionMap('admin_messages', adminMsgDocs),
      syncCollectionMap('student_messages', studentMsgDocs),
      syncCollectionMap('kusruthi_questions', kusruthiDocs),
    ]);

    const totalSynced =
      1 +
      mathsDocs.length +
      englishDocs.length +
      adabDocs.length +
      customDocs.length +
      admissionDocs.length +
      adminMsgDocs.length +
      studentMsgDocs.length +
      kusruthiDocs.length;

    return { ok: true, totalSynced };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Unable to sync secondary database.';
    if (rawMsg.toLowerCase().includes('permission') || rawMsg.toLowerCase().includes('denied')) {
      return {
        ok: false,
        error: 'Cloud account does not have Administrator database access. Please sign in with the authorized admin account.',
      };
    }
    return { ok: false, error: 'Secondary database sync encountered a temporary issue.' };
  }
}

export async function fetchAllCloudVaultCollections(): Promise<
  | { ok: true; groups: CloudVaultCollectionGroup[] }
  | { ok: false; error: string }
> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, error: 'Verify cloud administrator access first to view records.' };
  }

  try {
    const groups: CloudVaultCollectionGroup[] = await Promise.all(
      CLOUD_VAULT_COLLECTIONS.map(async (colMeta) => {
        try {
          const snap = await getDocs(query(collection(db, colMeta.name), limit(200)));
          const records: CloudVaultRecord[] = snap.docs.map((docSnap) => ({
            id: docSnap.id,
            fields: sanitizeJsonValue(docSnap.data()) as Record<string, unknown>,
          }));
          records.sort((a, b) => {
            const ao = typeof a.fields.order === 'number' ? a.fields.order : 0;
            const bo = typeof b.fields.order === 'number' ? b.fields.order : 0;
            return ao - bo;
          });
          return {
            collectionName: colMeta.name,
            label: colMeta.label,
            records,
          };
        } catch (error) {
          handleFirestoreError(error, OperationType.LIST, colMeta.name);
        }
      })
    );

    return { ok: true, groups };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    if (rawMsg.toLowerCase().includes('permission') || rawMsg.toLowerCase().includes('denied')) {
      return {
        ok: false,
        error: 'Access denied for this cloud account. Please verify with the authorized Administrator email.',
      };
    }
    return { ok: false, error: 'Unable to load secondary database records right now.' };
  }
}
