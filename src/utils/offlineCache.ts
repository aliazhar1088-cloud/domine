import type {
  AdmissionRecord,
  MathsUnitPhoto,
  PortalData,
  SiteCustomization,
} from '../types/portal';

const DB_NAME = 'wafd_portal_offline_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

interface OfflineAuthRecord {
  key: string;
  role: 'admin' | 'student';
  admissionNo?: string;
  passwordHash: string;
  student: AdmissionRecord | null;
  portalData: PortalData;
  updatedAt: number;
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function hashCredential(accountKey: string, secret: string): Promise<string> {
  const input = `wafd-offline::${accountKey}::${secret}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall back to deterministic hash if WebCrypto subtle is unavailable
  }
  let h1 = 0x811c9dc5;
  let h2 = 0xdeadbeef;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 2654435761);
  }
  return `${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
}

export async function cachePublicTheme(siteCustomization: SiteCustomization): Promise<void> {
  await idbSet('publicTheme', siteCustomization);
}

export async function getCachedPublicTheme(): Promise<SiteCustomization | null> {
  return idbGet<SiteCustomization>('publicTheme');
}

export async function cacheChapterMedia(
  cacheKey: string,
  photos: MathsUnitPhoto[]
): Promise<void> {
  if (!cacheKey) return;
  await idbSet(`media:${cacheKey}`, photos);
}

export async function getCachedChapterMedia(
  cacheKey: string
): Promise<MathsUnitPhoto[] | null> {
  if (!cacheKey) return null;
  const cached = await idbGet<MathsUnitPhoto[]>(`media:${cacheKey}`);
  return Array.isArray(cached) ? cached : null;
}

export async function cacheOfflineSession(params: {
  role: 'admin' | 'student';
  admissionNo?: string;
  password: string;
  student: AdmissionRecord | null;
  portalData: PortalData;
}): Promise<void> {
  const accountKey =
    params.role === 'admin'
      ? 'ADMIN'
      : (params.admissionNo || '').trim().toLowerCase();
  if (!accountKey || !params.password) return;

  const passwordHash = await hashCredential(accountKey, params.password);
  const record: OfflineAuthRecord = {
    key: accountKey,
    role: params.role,
    admissionNo: params.student?.admissionNo || params.admissionNo,
    passwordHash,
    student: params.student,
    portalData: params.portalData,
    updatedAt: Date.now(),
  };
  await idbSet(`auth:${accountKey}`, record);
  await idbSet(`portal:${accountKey}`, params.portalData);
}

export async function updateCachedPortalData(params: {
  role: 'admin' | 'student';
  admissionNo?: string;
  portalData: PortalData;
  student?: AdmissionRecord | null;
}): Promise<void> {
  const accountKey =
    params.role === 'admin'
      ? 'ADMIN'
      : (params.admissionNo || '').trim().toLowerCase();
  if (!accountKey) return;
  await idbSet(`portal:${accountKey}`, params.portalData);

  const existing = await idbGet<OfflineAuthRecord>(`auth:${accountKey}`);
  if (existing) {
    await idbSet(`auth:${accountKey}`, {
      ...existing,
      portalData: params.portalData,
      student: params.student !== undefined ? params.student : existing.student,
      updatedAt: Date.now(),
    });
  }
}

export async function verifyOfflineLogin(params: {
  admissionNo: string;
  password: string;
}): Promise<
  | {
      ok: true;
      role: 'admin' | 'student';
      student: AdmissionRecord | null;
      portalData: PortalData;
    }
  | { ok: false }
> {
  const enteredAdmission = params.admissionNo.trim();
  const enteredPassword = params.password.trim();

  // Check Admin offline login first if admission blank, ADMIN, or legacy single-field password
  if (!enteredAdmission || enteredAdmission.toUpperCase() === 'ADMIN') {
    if (!enteredPassword) return { ok: false };
    const adminRec = await idbGet<OfflineAuthRecord>('auth:ADMIN');
    if (!adminRec) return { ok: false };
    const candidateHash = await hashCredential('ADMIN', enteredPassword);
    if (candidateHash !== adminRec.passwordHash) return { ok: false };
    const latestData =
      (await idbGet<PortalData>('portal:ADMIN')) || adminRec.portalData;
    return {
      ok: true,
      role: 'admin',
      student: null,
      portalData: latestData,
    };
  }

  if (!enteredPassword) {
    // Legacy single-field admin password
    const adminRec = await idbGet<OfflineAuthRecord>('auth:ADMIN');
    if (adminRec) {
      const candidateHash = await hashCredential('ADMIN', enteredAdmission);
      if (candidateHash === adminRec.passwordHash) {
        const latestData =
          (await idbGet<PortalData>('portal:ADMIN')) || adminRec.portalData;
        return {
          ok: true,
          role: 'admin',
          student: null,
          portalData: latestData,
        };
      }
    }
    return { ok: false };
  }

  const studentKey = enteredAdmission.toLowerCase();
  const studentRec = await idbGet<OfflineAuthRecord>(`auth:${studentKey}`);
  if (!studentRec) return { ok: false };
  const candidateHash = await hashCredential(studentKey, enteredPassword);
  if (candidateHash !== studentRec.passwordHash) return { ok: false };
  const latestData =
    (await idbGet<PortalData>(`portal:${studentKey}`)) || studentRec.portalData;
  return {
    ok: true,
    role: 'student',
    student: studentRec.student,
    portalData: latestData,
  };
}
