import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { MongoClient } from 'mongodb';
import type { Collection, Db } from 'mongodb';
import {
  DEFAULT_ADMIN_KEY,
  DEFAULT_ADMIN_PROFILE,
  DEFAULT_DATA,
  normalizePortalData,
  sanitizeProfilePhotoDataUrl,
} from './src/data/portalStorage.ts';
import type {
  AdabChapter,
  AdabPhoto,
  AdminMessage,
  AdminProfile,
  AdmissionRecord,
  CustomSubject,
  EnglishChapter,
  HiddenSubjects,
  KusruthiQuestion,
  MathsUnit,
  MathsUnitPhoto,
  PortalData,
  SiteCustomization,
  StudentMessage,
} from './src/types/portal.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'portal-store.json');
const ENGLISH_PROGRESS_PATH = path.resolve(DATA_DIR, 'english-progress.json');
if (!STORE_PATH.startsWith(DATA_DIR + path.sep) || !ENGLISH_PROGRESS_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration.');
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const MONGODB_URI = (process.env.MONGODB_URI || '').trim();
const DEFAULT_MONGO_DB_NAME = 'study_portal';

interface PortalStateDoc {
  _id: string;
  data: PortalData;
  updatedAt: Date;
}

interface PortalSettingsDoc {
  _id: string;
  adminKey: string;
  adminProfile?: AdminProfile;
  hiddenSubjects: HiddenSubjects;
  siteCustomization?: SiteCustomization;
  scienceSeeded?: boolean;
  updatedAt: Date;
}

interface MathsUnitDoc extends Omit<MathsUnit, 'photos' | 'solutionPhotos'> {
  _id: string;
  order: number;
  photoIds: string[];
  solutionPdfName?: string;
  solutionPhotoIds?: string[];
  updatedAt: Date;
}

interface EnglishChapterDoc extends Omit<EnglishChapter, 'photos'> {
  _id: string;
  order: number;
  photoIds?: string[];
  updatedAt: Date;
}

interface AdabChapterDoc extends Omit<AdabChapter, 'photos'> {
  _id: string;
  order: number;
  photoIds: string[];
  updatedAt: Date;
}

interface PortalMediaDoc {
  _id: string;
  ownerType: 'maths' | 'maths-solution' | 'english' | 'adab' | 'custom' | 'legacy';
  ownerId: string;
  order: number;
  title?: string;
  caption?: string;
  imageData: string;
  hidden?: boolean;
  updatedAt: Date;
}

interface CustomSubjectSectionDoc extends Omit<CustomSubject['sections'][number], 'photos'> {
  photoIds?: string[];
}

interface CustomSubjectDoc extends Omit<CustomSubject, 'sections'> {
  _id: string;
  order: number;
  sections: CustomSubjectSectionDoc[];
  updatedAt: Date;
}

interface AdmissionDoc extends AdmissionRecord {
  _id: string;
  order: number;
  updatedAt: Date;
}

interface AdminMessageDoc extends AdminMessage {
  _id: string;
  order: number;
  updatedAt: Date;
}

interface StudentMessageDoc extends StudentMessage {
  _id: string;
  order: number;
  updatedAt: Date;
}

interface KusruthiQuestionDoc extends KusruthiQuestion {
  _id: string;
  order: number;
  updatedAt: Date;
}

export interface EnglishProgressState {
  currentLevel: number;
  highestLevelCompleted: number;
  xp: number;
  streak: number;
}

interface EnglishProgressDoc extends EnglishProgressState {
  _id: string;
  key: string;
  updatedAt: Date;
}

let mongoClient: MongoClient | null = null;
let mongoDb: Db | null = null;
let mongoConnectPromise: Promise<Db | null> | null = null;

function resolveMongoDbName(uri: string): string {
  const customDb = (process.env.MONGODB_DB_NAME || '').trim();
  if (customDb) return customDb;
  try {
    const normalizedUrl = uri.replace(/^mongodb(\+srv)?:\/\//, 'https://');
    const parsed = new URL(normalizedUrl);
    const dbPath = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    return dbPath || DEFAULT_MONGO_DB_NAME;
  } catch {
    return DEFAULT_MONGO_DB_NAME;
  }
}

async function getMongoDb(): Promise<Db | null> {
  if (!MONGODB_URI) return null;
  if (mongoDb) return mongoDb;
  if (mongoConnectPromise) return mongoConnectPromise;

  mongoConnectPromise = (async () => {
    try {
      const client = new MongoClient(MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        socketTimeoutMS: 12000,
      });
      await client.connect();
      const dbName = resolveMongoDbName(MONGODB_URI);
      const db = client.db(dbName);
      mongoClient = client;
      mongoDb = db;
      console.log(`Connected to MongoDB database "${dbName}" (multi-collection storage).`);
      return db;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown connection error';
      console.error('MongoDB connection failed, using local fallback:', msg);
      mongoConnectPromise = null;
      return null;
    }
  })();

  return mongoConnectPromise;
}

interface SessionPayload {
  role: 'admin' | 'student';
  admissionNo?: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

function safeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  if (!safeStringEqual(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (parsed.role !== 'admin' && parsed.role !== 'student') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function ensureStoreDirectory() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function ensureServerIntegrity(data: PortalData): PortalData {
  const fallbackAdminKey =
    (process.env.ADMIN_KEY && process.env.ADMIN_KEY.trim()) || DEFAULT_ADMIN_KEY;
  const adminKey = data.adminKey.trim() || fallbackAdminKey;
  const admissionNumbers = data.admissionNumbers.map((item) => ({
    ...item,
    password: item.password.trim() || item.admissionNo,
  }));
  return {
    ...data,
    adminKey,
    admissionNumbers,
  };
}

function loadStoreFromDisk(): PortalData {
  ensureStoreDirectory();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      return ensureServerIntegrity(normalizePortalData(parsed));
    } catch {
      // Fall through to re-seed default data if corrupted
    }
  }
  const initial = ensureServerIntegrity(normalizePortalData(DEFAULT_DATA));
  writeStoreToDisk(initial);
  return initial;
}

let diskWriteQueue: Promise<void> = Promise.resolve();

function writeStoreToDisk(data: PortalData): void {
  try {
    ensureStoreDirectory();
    const tempPath = path.resolve(
      DATA_DIR,
      `portal-store.${process.pid}.${Date.now()}.tmp`
    );
    if (!tempPath.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid temporary store path.');
    }
    fs.writeFileSync(tempPath, JSON.stringify(data), 'utf8');
    fs.renameSync(tempPath, STORE_PATH);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Disk write error';
    console.warn('Local disk store write skipped:', msg);
  }
}

function writeStoreToDiskAsync(data: PortalData): void {
  const serialized = JSON.stringify(data);
  diskWriteQueue = diskWriteQueue
    .then(async () => {
      ensureStoreDirectory();
      const tempPath = path.resolve(
        DATA_DIR,
        `portal-store.${process.pid}.${Date.now()}.tmp`
      );
      if (!tempPath.startsWith(DATA_DIR + path.sep)) {
        throw new Error('Invalid temporary store path.');
      }
      await fs.promises.writeFile(tempPath, serialized, 'utf8');
      await fs.promises.rename(tempPath, STORE_PATH);
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : 'Disk write error';
      console.warn('Local disk store write skipped:', msg);
    });
}

let cachedStore: PortalData = loadStoreFromDisk();
let mongoHydrated = false;
let mongoHydrationPromise: Promise<PortalData> | null = null;
let lastSyncedMediaSignature = '';
let lastSavedSettingsHash = '';
const lastSavedDocHashes = new Map<string, Map<string, string>>();

function computeDocHash<T extends { _id: string; updatedAt?: unknown }>(doc: T): string {
  const { updatedAt: _ignored, ...rest } = doc;
  return JSON.stringify(rest);
}

function computeMediaDocHash(doc: PortalMediaDoc): string {
  return `${doc.ownerType}|${doc.ownerId}|${doc.order}|${doc.title}|${doc.caption}|${doc.hidden ? 1 : 0}|${doc.imageData.length}|${doc.imageData.slice(-32)}`;
}

function computeSettingsHash(
  adminKey: string,
  adminProfile: AdminProfile,
  hiddenSubjects: PortalData['hiddenSubjects'],
  siteCustomization?: PortalData['siteCustomization']
): string {
  return JSON.stringify({ adminKey, adminProfile, hiddenSubjects, siteCustomization });
}

function computeMediaSignature(data: PortalData): string {
  const parts: string[] = [];
  data.maths.forEach((u) => {
    (u.photos || []).forEach((p) => {
      parts.push(`m:${u.id}:${p.id}:${p.imageData.length}:${p.imageData.slice(-24)}`);
    });
    (u.solutionPhotos || []).forEach((p) => {
      parts.push(`ms:${u.id}:${p.id}:${p.imageData.length}:${p.imageData.slice(-24)}`);
    });
  });
  data.english.forEach((c) => {
    (c.photos || []).forEach((p) => {
      parts.push(`e:${c.id}:${p.id}:${p.imageData.length}:${p.imageData.slice(-24)}`);
    });
  });
  data.adabChapters.forEach((ch) => {
    ch.photos.forEach((p) => {
      parts.push(`a:${ch.id}:${p.id}:${p.imageData.length}:${p.imageData.slice(-24)}`);
    });
  });
  data.customSubjects.forEach((s) => {
    s.sections.forEach((sec) => {
      (sec.photos || []).forEach((p) => {
        parts.push(`c:${s.id}:${sec.id}:${p.id}:${p.imageData.length}:${p.imageData.slice(-24)}`);
      });
    });
  });
  data.adabPhotos.forEach((p) => {
    parts.push(`l:${p.id}:${p.hidden ? 1 : 0}:${p.imageData.length}:${p.imageData.slice(-24)}`);
  });
  return parts.join('|');
}

async function syncCollectionDocs<T extends { _id: string; updatedAt?: unknown }>(
  collectionName: string,
  col: Collection<T>,
  docs: T[],
  batchSize = 50,
  hashFn: (doc: T) => string = computeDocHash
): Promise<void> {
  const seen = new Map<string, T>();
  for (const doc of docs) {
    seen.set(doc._id, doc);
  }
  const uniqueDocs = Array.from(seen.values());
  const prevHashes = lastSavedDocHashes.get(collectionName);
  const nextHashes = new Map<string, string>();
  const changedDocs: T[] = [];

  for (const doc of uniqueDocs) {
    const nextHash = hashFn(doc);
    nextHashes.set(doc._id, nextHash);
    if (!prevHashes || prevHashes.get(doc._id) !== nextHash) {
      changedDocs.push(doc);
    }
  }

  const removedIds: string[] = [];
  if (prevHashes) {
    for (const oldId of prevHashes.keys()) {
      if (!nextHashes.has(oldId)) {
        removedIds.push(oldId);
      }
    }
  }

  const writePromises: Promise<unknown>[] = [];
  for (let i = 0; i < changedDocs.length; i += batchSize) {
    const slice = changedDocs.slice(i, i + batchSize);
    writePromises.push(
      col.bulkWrite(
        slice.map((doc) => ({
          replaceOne: {
            filter: { _id: doc._id } as never,
            replacement: doc as never,
            upsert: true,
          },
        })),
        { ordered: false }
      )
    );
  }

  if (!prevHashes) {
    const keepIds = uniqueDocs.map((d) => d._id);
    writePromises.push(
      col.deleteMany(keepIds.length > 0 ? ({ _id: { $nin: keepIds } } as never) : {})
    );
  } else if (removedIds.length > 0) {
    writePromises.push(col.deleteMany({ _id: { $in: removedIds } } as never));
  }

  if (writePromises.length > 0) {
    await Promise.all(writePromises);
  }
  lastSavedDocHashes.set(collectionName, nextHashes);
}

async function loadStoreFromMongo(db: Db): Promise<PortalData | null> {
  const settings = await db
    .collection<PortalSettingsDoc>('portal_settings')
    .findOne({ _id: 'main' });

  if (!settings) {
    return null;
  }

  const sortByOrder = <T extends { order?: number }>(docs: T[]): T[] =>
    docs.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const [
    mathsDocs,
    englishDocs,
    adabDocs,
    mediaDocs,
    customDocs,
    admissionDocs,
    adminMsgDocs,
    studentMsgDocs,
    kusruthiDocs,
  ] = await Promise.all([
    db.collection<MathsUnitDoc>('maths_units').find().toArray().then(sortByOrder),
    db.collection<EnglishChapterDoc>('english_chapters').find().toArray().then(sortByOrder),
    db.collection<AdabChapterDoc>('adab_chapters').find().toArray().then(sortByOrder),
    db.collection<PortalMediaDoc>('portal_media').find().toArray().then(sortByOrder),
    db.collection<CustomSubjectDoc>('custom_subjects').find().toArray().then(sortByOrder),
    db.collection<AdmissionDoc>('portal_admissions').find().toArray().then(sortByOrder),
    db.collection<AdminMessageDoc>('admin_messages').find().toArray().then(sortByOrder),
    db.collection<StudentMessageDoc>('student_messages').find().toArray().then(sortByOrder),
    db.collection<KusruthiQuestionDoc>('kusruthi_questions').find().toArray().then(sortByOrder),
  ]);

  const setHashCache = <T extends { _id: string; updatedAt?: unknown }>(
    colName: string,
    docs: T[],
    hashFn: (doc: T) => string = computeDocHash
  ) => {
    const map = new Map<string, string>();
    docs.forEach((d) => map.set(d._id, hashFn(d)));
    lastSavedDocHashes.set(colName, map);
  };
  setHashCache('maths_units', mathsDocs);
  setHashCache('english_chapters', englishDocs);
  setHashCache('adab_chapters', adabDocs);
  setHashCache('portal_media', mediaDocs, computeMediaDocHash);
  setHashCache('custom_subjects', customDocs);
  setHashCache('portal_admissions', admissionDocs);
  setHashCache('admin_messages', adminMsgDocs);
  setHashCache('student_messages', studentMsgDocs);
  setHashCache('kusruthi_questions', kusruthiDocs);
  lastSavedSettingsHash = computeSettingsHash(
    settings.adminKey,
    settings.adminProfile || DEFAULT_ADMIN_PROFILE,
    settings.hiddenSubjects,
    settings.siteCustomization
  );

  const mediaById = new Map<string, PortalMediaDoc>();
  const legacyPhotos: AdabPhoto[] = [];
  for (const m of mediaDocs) {
    mediaById.set(m._id, m);
    if (m.ownerType === 'legacy') {
      legacyPhotos.push({
        id: m._id,
        title: m.title || 'Page',
        caption: m.caption || '',
        imageData: m.imageData,
        hidden: Boolean(m.hidden),
      });
    }
  }

  const maths: MathsUnit[] = mathsDocs.map((u) => {
    const photos: MathsUnitPhoto[] = (u.photoIds || [])
      .map((pid) => mediaById.get(pid))
      .filter((m): m is PortalMediaDoc => Boolean(m))
      .map((m) => ({
        id: m._id,
        title: m.title,
        caption: m.caption,
        imageData: m.imageData,
      }));
    const solutionPhotos: MathsUnitPhoto[] = (u.solutionPhotoIds || [])
      .map((pid) => mediaById.get(pid))
      .filter((m): m is PortalMediaDoc => Boolean(m))
      .map((m) => ({
        id: m._id,
        title: m.title,
        caption: m.caption,
        imageData: m.imageData,
      }));
    return {
      id: u.id,
      unitLabel: u.unitLabel,
      title: u.title,
      category: u.category,
      tag: u.tag,
      summary: u.summary,
      notes: u.notes,
      pdfName: u.pdfName || '',
      photos,
      solutionPdfName: u.solutionPdfName || '',
      solutionPhotos,
      figureItOutQuestions: u.figureItOutQuestions || [],
      hidden: Boolean(u.hidden),
    };
  });

  const english: EnglishChapter[] = englishDocs.map((c) => {
    const photos: MathsUnitPhoto[] = (c.photoIds || [])
      .map((pid) => mediaById.get(pid))
      .filter((m): m is PortalMediaDoc => Boolean(m))
      .map((m) => ({
        id: m._id,
        title: m.title,
        caption: m.caption,
        imageData: m.imageData,
      }));
    return {
      id: c.id,
      chapterLabel: c.chapterLabel,
      title: c.title,
      tag: c.tag,
      summary: c.summary,
      notes: c.notes,
      pdfName: c.pdfName || '',
      photos,
      wordMeanings: c.wordMeanings || [],
      phrases: c.phrases || [],
      hidden: Boolean(c.hidden),
    };
  });

  const adabChapters: AdabChapter[] = adabDocs.map((ch) => {
    const photos: MathsUnitPhoto[] = (ch.photoIds || [])
      .map((pid) => mediaById.get(pid))
      .filter((m): m is PortalMediaDoc => Boolean(m))
      .map((m) => ({
        id: m._id,
        title: m.title,
        caption: m.caption,
        imageData: m.imageData,
      }));
    return {
      id: ch.id,
      chapterNumber: ch.chapterNumber,
      chapterLabel: ch.chapterLabel,
      title: ch.title,
      summary: ch.summary,
      pdfName: ch.pdfName || '',
      photos,
      hidden: Boolean(ch.hidden),
    };
  });

  const customSubjects: CustomSubject[] = customDocs.map((s) => ({
    id: s.id,
    name: s.name,
    sections: (s.sections || []).map((sec) => {
      const photosFromMedia: MathsUnitPhoto[] = (sec.photoIds || [])
        .map((pid) => mediaById.get(pid))
        .filter((m): m is PortalMediaDoc => Boolean(m))
        .map((m) => ({
          id: m._id,
          title: m.title,
          caption: m.caption,
          imageData: m.imageData,
        }));
      const legacyInlinePhotos = (sec as { photos?: MathsUnitPhoto[] }).photos || [];
      return {
        id: sec.id,
        label: sec.label,
        title: sec.title,
        summary: sec.summary,
        notes: sec.notes,
        pdfName: sec.pdfName || '',
        photos: photosFromMedia.length > 0 ? photosFromMedia : legacyInlinePhotos,
        hidden: Boolean(sec.hidden),
      };
    }),
  }));

  const admissionNumbers: AdmissionRecord[] = admissionDocs.map((a) => ({
    admissionNo: a.admissionNo,
    password: a.password,
    studentName: a.studentName,
    className: a.className || '',
    phone: a.phone || '',
    bio: a.bio || '',
    profilePhoto: a.profilePhoto || '',
    profileUpdatedAt: a.profileUpdatedAt || '',
    passwordUpdatedAt: a.passwordUpdatedAt || '',
    allowMessage: Boolean(a.allowMessage),
    kusruthiMarks: typeof a.kusruthiMarks === 'number' ? a.kusruthiMarks : 0,
  }));

  const messages: AdminMessage[] = adminMsgDocs.map((m) => ({
    id: m.id,
    title: m.title,
    body: m.body,
    time: m.time,
    audience: m.audience,
    targetAdmissionNo: m.targetAdmissionNo,
  }));

  const studentMessages: StudentMessage[] = studentMsgDocs.map((m) => ({
    id: m.id,
    admissionNo: m.admissionNo,
    studentName: m.studentName,
    title: m.title,
    body: m.body,
    time: m.time,
  }));

  const kusruthiQuestions: KusruthiQuestion[] = kusruthiDocs.map((q) => ({
    id: q.id,
    question: q.question,
    expectedAnswer: q.expectedAnswer,
    assignedToAdmissionNo: q.assignedToAdmissionNo,
    status: q.status,
    submittedAnswer: q.submittedAnswer,
    answeredAt: q.answeredAt,
    createdAt: q.createdAt,
  }));

  return ensureServerIntegrity(
    normalizePortalData({
      maths,
      english,
      adabChapters,
      customSubjects,
      admissionNumbers,
      messages,
      studentMessages,
      kusruthiQuestions,
      adabPhotos: legacyPhotos,
      hiddenSubjects: settings.hiddenSubjects,
      adminKey: settings.adminKey,
      adminProfile: settings.adminProfile || DEFAULT_ADMIN_PROFILE,
      siteCustomization: settings.siteCustomization,
      scienceSeeded: Boolean(settings.scienceSeeded),
    })
  );
}

async function saveStoreToMongo(db: Db, data: PortalData): Promise<void> {
  const now = new Date();
  const mediaDocs: PortalMediaDoc[] = [];

  const mathsDocs: MathsUnitDoc[] = data.maths.map((u, idx) => {
    const photoIds: string[] = [];
    const mediaPrefix = `maths:${u.id}:`;
    (u.photos || []).forEach((p, pIdx) => {
      const mediaId = p.id.startsWith(mediaPrefix) ? p.id : `${mediaPrefix}${p.id}`;
      photoIds.push(mediaId);
      mediaDocs.push({
        _id: mediaId,
        ownerType: 'maths',
        ownerId: u.id,
        order: pIdx,
        title: p.title,
        caption: p.caption,
        imageData: p.imageData,
        updatedAt: now,
      });
    });

    const solutionPhotoIds: string[] = [];
    const solutionPrefix = `maths-solution:${u.id}:`;
    (u.solutionPhotos || []).forEach((p, pIdx) => {
      const mediaId = p.id.startsWith(solutionPrefix) ? p.id : `${solutionPrefix}${p.id}`;
      solutionPhotoIds.push(mediaId);
      mediaDocs.push({
        _id: mediaId,
        ownerType: 'maths-solution',
        ownerId: u.id,
        order: pIdx,
        title: p.title,
        caption: p.caption,
        imageData: p.imageData,
        updatedAt: now,
      });
    });

    return {
      _id: u.id,
      order: idx,
      id: u.id,
      unitLabel: u.unitLabel,
      title: u.title,
      category: u.category,
      tag: u.tag,
      summary: u.summary,
      notes: u.notes,
      pdfName: u.pdfName || '',
      photoIds,
      solutionPdfName: u.solutionPdfName || '',
      solutionPhotoIds,
      figureItOutQuestions: u.figureItOutQuestions,
      hidden: Boolean(u.hidden),
      updatedAt: now,
    };
  });

  const englishDocs: EnglishChapterDoc[] = data.english.map((c, idx) => {
    const photoIds: string[] = [];
    const mediaPrefix = `english:${c.id}:`;
    (c.photos || []).forEach((p, pIdx) => {
      const mediaId = p.id.startsWith(mediaPrefix) ? p.id : `${mediaPrefix}${p.id}`;
      photoIds.push(mediaId);
      mediaDocs.push({
        _id: mediaId,
        ownerType: 'english',
        ownerId: c.id,
        order: pIdx,
        title: p.title,
        caption: p.caption,
        imageData: p.imageData,
        updatedAt: now,
      });
    });
    return {
      _id: c.id,
      order: idx,
      id: c.id,
      chapterLabel: c.chapterLabel,
      title: c.title,
      tag: c.tag,
      summary: c.summary,
      notes: c.notes,
      pdfName: c.pdfName || '',
      photoIds,
      wordMeanings: c.wordMeanings,
      phrases: c.phrases,
      hidden: Boolean(c.hidden),
      updatedAt: now,
    };
  });

  const adabDocs: AdabChapterDoc[] = data.adabChapters.map((ch, idx) => {
    const photoIds: string[] = [];
    const mediaPrefix = `adab:${ch.id}:`;
    ch.photos.forEach((p, pIdx) => {
      const mediaId = p.id.startsWith(mediaPrefix) ? p.id : `${mediaPrefix}${p.id}`;
      photoIds.push(mediaId);
      mediaDocs.push({
        _id: mediaId,
        ownerType: 'adab',
        ownerId: ch.id,
        order: pIdx,
        title: p.title,
        caption: p.caption,
        imageData: p.imageData,
        updatedAt: now,
      });
    });
    return {
      _id: ch.id,
      order: idx,
      id: ch.id,
      chapterNumber: ch.chapterNumber,
      chapterLabel: ch.chapterLabel,
      title: ch.title,
      summary: ch.summary,
      pdfName: ch.pdfName || '',
      photoIds,
      hidden: Boolean(ch.hidden),
      updatedAt: now,
    };
  });

  data.adabPhotos.forEach((p, idx) => {
    const mediaId = p.id.startsWith('legacy:') ? p.id : `legacy:${p.id}`;
    mediaDocs.push({
      _id: mediaId,
      ownerType: 'legacy',
      ownerId: 'legacy',
      order: idx,
      title: p.title,
      caption: p.caption,
      imageData: p.imageData,
      hidden: Boolean(p.hidden),
      updatedAt: now,
    });
  });

  const customDocs: CustomSubjectDoc[] = data.customSubjects.map((s, idx) => ({
    _id: s.id,
    order: idx,
    id: s.id,
    name: s.name,
    sections: s.sections.map((sec) => {
      const photoIds: string[] = [];
      const mediaPrefix = `custom:${s.id}:${sec.id}:`;
      (sec.photos || []).forEach((p, pIdx) => {
        const mediaId = p.id.startsWith(mediaPrefix) ? p.id : `${mediaPrefix}${p.id}`;
        photoIds.push(mediaId);
        mediaDocs.push({
          _id: mediaId,
          ownerType: 'custom',
          ownerId: `${s.id}:${sec.id}`,
          order: pIdx,
          title: p.title,
          caption: p.caption,
          imageData: p.imageData,
          updatedAt: now,
        });
      });
      return {
        id: sec.id,
        label: sec.label,
        title: sec.title,
        summary: sec.summary,
        notes: sec.notes,
        pdfName: sec.pdfName || '',
        photoIds,
        hidden: Boolean(sec.hidden),
      };
    }),
    updatedAt: now,
  }));

  const admissionDocs: AdmissionDoc[] = data.admissionNumbers.map((a, idx) => ({
    _id: a.admissionNo.trim().toLowerCase(),
    order: idx,
    admissionNo: a.admissionNo,
    password: a.password,
    studentName: a.studentName,
    className: a.className || '',
    phone: a.phone || '',
    bio: a.bio || '',
    profilePhoto: a.profilePhoto || '',
    profileUpdatedAt: a.profileUpdatedAt || '',
    passwordUpdatedAt: a.passwordUpdatedAt || '',
    allowMessage: Boolean(a.allowMessage),
    kusruthiMarks: a.kusruthiMarks || 0,
    updatedAt: now,
  }));

  const adminMsgDocs: AdminMessageDoc[] = data.messages.map((m, idx) => ({
    _id: m.id,
    order: idx,
    id: m.id,
    title: m.title,
    body: m.body,
    time: m.time,
    audience: m.audience,
    targetAdmissionNo: m.targetAdmissionNo,
    updatedAt: now,
  }));

  const studentMsgDocs: StudentMessageDoc[] = data.studentMessages.map((m, idx) => ({
    _id: m.id,
    order: idx,
    id: m.id,
    admissionNo: m.admissionNo,
    studentName: m.studentName,
    title: m.title,
    body: m.body,
    time: m.time,
    updatedAt: now,
  }));

  const kusruthiDocs: KusruthiQuestionDoc[] = data.kusruthiQuestions.map((q, idx) => ({
    _id: q.id,
    order: idx,
    id: q.id,
    question: q.question,
    expectedAnswer: q.expectedAnswer,
    assignedToAdmissionNo: q.assignedToAdmissionNo,
    status: q.status,
    submittedAnswer: q.submittedAnswer,
    answeredAt: q.answeredAt,
    createdAt: q.createdAt,
    updatedAt: now,
  }));

  const nextMediaSig = computeMediaSignature(data);
  const mediaChanged = nextMediaSig !== lastSyncedMediaSignature;
  const nextSettingsHash = computeSettingsHash(
    data.adminKey,
    data.adminProfile,
    data.hiddenSubjects,
    data.siteCustomization
  );
  const settingsChanged = nextSettingsHash !== lastSavedSettingsHash;

  const collectionWrites: Promise<unknown>[] = [
    syncCollectionDocs('maths_units', db.collection<MathsUnitDoc>('maths_units'), mathsDocs),
    syncCollectionDocs(
      'english_chapters',
      db.collection<EnglishChapterDoc>('english_chapters'),
      englishDocs
    ),
    syncCollectionDocs('adab_chapters', db.collection<AdabChapterDoc>('adab_chapters'), adabDocs),
    syncCollectionDocs('custom_subjects', db.collection<CustomSubjectDoc>('custom_subjects'), customDocs),
    syncCollectionDocs(
      'portal_admissions',
      db.collection<AdmissionDoc>('portal_admissions'),
      admissionDocs
    ),
    syncCollectionDocs('admin_messages', db.collection<AdminMessageDoc>('admin_messages'), adminMsgDocs),
    syncCollectionDocs(
      'student_messages',
      db.collection<StudentMessageDoc>('student_messages'),
      studentMsgDocs
    ),
    syncCollectionDocs(
      'kusruthi_questions',
      db.collection<KusruthiQuestionDoc>('kusruthi_questions'),
      kusruthiDocs
    ),
  ];

  if (mediaChanged) {
    collectionWrites.push(
      syncCollectionDocs(
        'portal_media',
        db.collection<PortalMediaDoc>('portal_media'),
        mediaDocs,
        20,
        computeMediaDocHash
      )
    );
  }

  if (settingsChanged) {
    collectionWrites.push(
      db.collection<PortalSettingsDoc>('portal_settings').replaceOne(
        { _id: 'main' },
        {
          adminKey: data.adminKey,
          adminProfile: data.adminProfile,
          hiddenSubjects: data.hiddenSubjects,
          siteCustomization: data.siteCustomization,
          scienceSeeded: Boolean(data.scienceSeeded),
          updatedAt: now,
        },
        { upsert: true }
      )
    );
  }

  await Promise.all(collectionWrites);

  lastSyncedMediaSignature = nextMediaSig;
  lastSavedSettingsHash = nextSettingsHash;
}

async function getStore(): Promise<PortalData> {
  if (!MONGODB_URI || mongoHydrated) {
    return cachedStore;
  }
  if (mongoHydrationPromise) {
    return mongoHydrationPromise;
  }

  mongoHydrationPromise = (async () => {
    const db = await getMongoDb();
    if (db) {
      try {
        const fromCollections = await loadStoreFromMongo(db);
        if (fromCollections) {
          cachedStore = fromCollections;
          lastSyncedMediaSignature = computeMediaSignature(fromCollections);
          mongoHydrated = true;
          return fromCollections;
        }

        // Migrate automatically from legacy single-doc portal_state if present
        const legacyDoc = await db
          .collection<PortalStateDoc>('portal_state')
          .findOne({ _id: 'main' });
        const seed =
          legacyDoc && legacyDoc.data
            ? ensureServerIntegrity(normalizePortalData(legacyDoc.data))
            : ensureServerIntegrity(cachedStore);

        await saveStoreToMongo(db, seed);
        cachedStore = seed;
        mongoHydrated = true;
        return seed;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Read error';
        console.error('MongoDB read error:', msg);
      }
    }
    return cachedStore;
  })().finally(() => {
    mongoHydrationPromise = null;
  });

  return mongoHydrationPromise;
}

async function saveStore(next: PortalData): Promise<PortalData> {
  const sanitized = ensureServerIntegrity(normalizePortalData(next));
  cachedStore = sanitized;
  writeStoreToDiskAsync(sanitized);
  const db = await getMongoDb();
  if (db) {
    await saveStoreToMongo(db, sanitized);
    mongoHydrated = true;
  }
  return sanitized;
}

function loadEnglishProgressMapFromDisk(): Record<string, EnglishProgressState> {
  try {
    if (fs.existsSync(ENGLISH_PROGRESS_PATH)) {
      const raw = fs.readFileSync(ENGLISH_PROGRESS_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, EnglishProgressState>;
      }
    }
  } catch {
    // Ignore read errors
  }
  return {};
}

function writeEnglishProgressMapToDisk(map: Record<string, EnglishProgressState>): void {
  try {
    ensureStoreDirectory();
    fs.writeFileSync(ENGLISH_PROGRESS_PATH, JSON.stringify(map, null, 2), 'utf8');
  } catch {
    // Ignore disk write errors
  }
}

function sanitizeEnglishProgress(raw: unknown): EnglishProgressState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const toInt = (val: unknown, min: number, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.floor(val)) : fallback;
  return {
    currentLevel: toInt(obj.currentLevel, 1, 1),
    highestLevelCompleted: toInt(obj.highestLevelCompleted, 0, 0),
    xp: toInt(obj.xp, 0, 0),
    streak: toInt(obj.streak, 0, 0),
  };
}

async function getEnglishProgress(userKey: string): Promise<EnglishProgressState> {
  const normalizedKey = userKey.trim().toLowerCase() || 'admin';
  const db = await getMongoDb();
  if (db) {
    try {
      const doc = await db
        .collection<EnglishProgressDoc>('english_progress')
        .findOne({ _id: normalizedKey });
      if (doc) {
        return sanitizeEnglishProgress(doc);
      }
    } catch {
      // Fall back to disk cache
    }
  }
  const diskMap = loadEnglishProgressMapFromDisk();
  return sanitizeEnglishProgress(diskMap[normalizedKey]);
}

async function saveEnglishProgress(
  userKey: string,
  progress: EnglishProgressState
): Promise<EnglishProgressState> {
  const normalizedKey = userKey.trim().toLowerCase() || 'admin';
  const clean = sanitizeEnglishProgress(progress);
  const db = await getMongoDb();
  if (db) {
    await db.collection<EnglishProgressDoc>('english_progress').replaceOne(
      { _id: normalizedKey },
      {
        key: normalizedKey,
        ...clean,
        updatedAt: new Date(),
      },
      { upsert: true }
    );
  }
  const diskMap = loadEnglishProgressMapFromDisk();
  diskMap[normalizedKey] = clean;
  writeEnglishProgressMapToDisk(diskMap);
  return clean;
}

function stripHeavyMediaForShell(store: PortalData): PortalData {
  const stripPhotoList = (photos: MathsUnitPhoto[] | undefined): MathsUnitPhoto[] =>
    (photos || []).map((p) => ({
      id: p.id,
      title: p.title,
      caption: p.caption,
      imageData: '',
    }));

  return {
    ...store,
    maths: store.maths.map((u) => ({
      ...u,
      photos: stripPhotoList(u.photos),
      solutionPhotos: stripPhotoList(u.solutionPhotos),
    })),
    english: store.english.map((c) => ({
      ...c,
      photos: stripPhotoList(c.photos),
    })),
    adabChapters: store.adabChapters.map((ch) => ({
      ...ch,
      photos: stripPhotoList(ch.photos),
    })),
    customSubjects: store.customSubjects.map((s) => ({
      ...s,
      sections: s.sections.map((sec) => ({
        ...sec,
        photos: stripPhotoList(sec.photos),
      })),
    })),
    adabPhotos: store.adabPhotos.map((p) => ({
      ...p,
      imageData: '',
    })),
  };
}

function hydrateIncomingPhotosWithExisting(
  incomingPhotos: MathsUnitPhoto[] | undefined,
  existingPhotosById: Map<string, string>
): MathsUnitPhoto[] {
  return (incomingPhotos || [])
    .map((p) => ({
      ...p,
      imageData: p.imageData || existingPhotosById.get(p.id) || '',
    }))
    .filter((p) => Boolean(p.imageData));
}

function sanitizeForAdmin(store: PortalData, revealPasswords: boolean): PortalData {
  const light = stripHeavyMediaForShell(store);
  if (revealPasswords) {
    return light;
  }
  return {
    ...light,
    adminKey: '',
    admissionNumbers: light.admissionNumbers.map((item) => ({
      ...item,
      password: '',
    })),
  };
}

function sanitizeForStudent(store: PortalData, admissionNo: string): PortalData {
  const light = stripHeavyMediaForShell(store);
  const targetLower = admissionNo.trim().toLowerCase();
  const selfRecord = light.admissionNumbers.find(
    (item) => item.admissionNo.trim().toLowerCase() === targetLower
  );
  return {
    ...light,
    adminKey: '',
    adminProfile: {
      displayName: light.adminProfile?.displayName || 'Admin',
    },
    admissionNumbers: selfRecord ? [{ ...selfRecord, password: '' }] : [],
    messages: light.messages.filter((msg) => {
      if (msg.audience !== 'own') return true;
      return (msg.targetAdmissionNo || '').trim().toLowerCase() === targetLower;
    }),
    studentMessages: light.studentMessages.filter(
      (msg) => msg.admissionNo.trim().toLowerCase() === targetLower
    ),
    kusruthiQuestions: light.kusruthiQuestions
      .filter((q) => q.assignedToAdmissionNo.trim().toLowerCase() === targetLower)
      .map((q) => ({
        ...q,
        expectedAnswer: q.status === 'active' ? '' : q.expectedAnswer,
      })),
  };
}

const EASY_MALAYALAM_KUSRUTHI_POOL: Array<{
  question: string;
  expectedAnswer: string;
  aliases: string[];
}> = [
  {
    question: 'വെള്ളത്തിൽ വീണാലും ഒട്ടും നനയാത്തത് എന്താണ്?',
    expectedAnswer: 'നിഴൽ (Shadow)',
    aliases: ['നിഴൽ', 'നിഴല്', 'nizhal', 'nijal', 'shadow'],
  },
  {
    question: 'കണ്ണുകളില്ലാതെ കരയുകയും ചിറകുകളില്ലാതെ പറക്കുകയും ചെയ്യുന്നത് ആരാണ്?',
    expectedAnswer: 'മേഘം (Cloud)',
    aliases: ['മേഘം', 'മേഘങ്ങൾ', 'megham', 'megam', 'cloud', 'clouds'],
  },
  {
    question: 'ഒരു കൊമ്പിൽ മൂന്ന് കണ്ണുള്ളത് എന്താണ്?',
    expectedAnswer: 'തേങ്ങ (Coconut)',
    aliases: ['തേങ്ങ', 'നാളികേരം', 'thenga', 'nalikeram', 'coconut'],
  },
  {
    question: 'പച്ചക്കൊട്ടാരത്തിൽ ചുവന്ന താമസക്കാർ, കറുത്ത കുപ്പായമിട്ടവർ. ആരാണിത്?',
    expectedAnswer: 'തണ്ണിമത്തൻ (Watermelon)',
    aliases: ['തണ്ണിമത്തൻ', 'വത്തക്ക', 'thannimathan', 'vathakka', 'watermelon'],
  },
  {
    question: 'കൈയ്യും കാലുമില്ലാതെ ഓടിക്കൊണ്ടിരിക്കുന്നത് എന്താണ്?',
    expectedAnswer: 'വെള്ളം / നദി / സമയം (Water / River / Time)',
    aliases: ['വെള്ളം', 'നദി', 'സമയം', 'കാറ്റ്', 'vellam', 'nadi', 'samayam', 'water', 'river', 'time'],
  },
  {
    question: 'പല്ലുകൾ ഒരുപാടുണ്ട്, പക്ഷേ കടിക്കാൻ കഴിയില്ല. എന്താണിത്?',
    expectedAnswer: 'ചീപ്പ് (Comb)',
    aliases: ['ചീപ്പ്', 'ചീർപ്പ്', 'cheepp', 'cheerpp', 'comb'],
  },
  {
    question: 'തലയുണ്ട്, പക്ഷേ ശരീരമില്ല. കഴുത്തില്ല, പക്ഷേ തൊപ്പിയുണ്ട്. എന്താണ്?',
    expectedAnswer: 'ആണി / കൂൺ (Nail / Mushroom)',
    aliases: ['ആണി', 'കൂൺ', 'aani', 'koon', 'mushroom', 'nail'],
  },
  {
    question: 'എത്ര കൊടുത്താലും തീരാത്തത് എന്താണ്?',
    expectedAnswer: 'അറിവ് / വിദ്യ / സ്നേഹം (Knowledge / Love)',
    aliases: ['അറിവ്', 'വിദ്യ', 'സ്നേഹം', 'arivu', 'vidya', 'sneham', 'knowledge', 'love'],
  },
  {
    question: 'രാവിലെ നാലു കാലിലും ഉച്ചയ്ക്ക് രണ്ടു കാലിലും വൈകിട്ട് മൂന്നു കാലിലും നടക്കുന്നത് ആര്?',
    expectedAnswer: 'മനുഷ്യൻ (Human)',
    aliases: ['മനുഷ്യൻ', 'manushyan', 'human', 'man', 'person'],
  },
  {
    question: 'വാ തുറക്കാതെ സംസാരിക്കുകയും കാതില്ലാതെ കേൾക്കുകയും ചെയ്യുന്നത് എന്താണ്?',
    expectedAnswer: 'ഫോൺ / കത്ത് / പുസ്തകം (Phone / Letter / Book)',
    aliases: ['ഫോൺ', 'മൊബൈൽ', 'കത്ത്', 'പുസ്തകം', 'phone', 'mobile', 'letter', 'book', 'pusthakam'],
  },
  {
    question: 'കാട്ടിൽ പോയാൽ വീട്ടിലേക്ക് നോക്കും, വീട്ടിൽ വന്നാൽ കാട്ടിലേക്ക് നോക്കും. എന്താണ്?',
    expectedAnswer: 'കോടാലി (Axe)',
    aliases: ['കോടാലി', 'മഴു', 'kodali', 'mazhu', 'axe'],
  },
  {
    question: 'അടിത്തട്ടിൽ കിടക്കും, വെള്ളം കുടിച്ചാൽ വീർക്കും, വെയിലത്ത് വെച്ചാൽ ചുരുങ്ങും. എന്താണ്?',
    expectedAnswer: 'സ്പോഞ്ച് (Sponge)',
    aliases: ['സ്പോഞ്ച്', 'sponge'],
  },
  {
    question: 'പൊട്ടിച്ചാൽ മാത്രം ഉപയോഗിക്കാൻ കഴിയുന്ന സാധനം എന്താണ്?',
    expectedAnswer: 'മുട്ട (Egg)',
    aliases: ['മുട്ട', 'mutta', 'muta', 'egg'],
  },
  {
    question: 'കറുത്ത പട്ടിക്ക് വെളുത്ത വാല്, എത്ര കഴുകിയാലും വെളുക്കാത്തത് എന്താണ്?',
    expectedAnswer: 'രാത്രി / കരി (Night / Charcoal)',
    aliases: ['കരി', 'രാത്രി', 'kari', 'rathri', 'ratree', 'charcoal', 'coal', 'night'],
  },
  {
    question: 'ഓടിക്കൊണ്ടിരിക്കും, പക്ഷേ ഒരിക്കലും ക്ഷീണിക്കില്ല. എന്താണ്?',
    expectedAnswer: 'ഘടികാരം / നദി (Clock / River)',
    aliases: ['ഘടികാരം', 'വാച്ച്', 'ക്ലോക്ക്', 'നദി', 'gadikaram', 'ghadikaram', 'clock', 'watch', 'river', 'nadi'],
  },
  {
    question: 'പൂവില്ല, കായുണ്ട്; ഇലയില്ല, വേരുണ്ട്. എന്താണത്?',
    expectedAnswer: 'ഉരുളക്കിഴങ്ങ് / പല്ല് (Potato / Tooth)',
    aliases: ['ഉരുളക്കിഴങ്ങ്', 'പല്ല്', 'potato', 'urulakizhangu', 'urulakizhang', 'urula', 'pallu', 'pal'],
  },
  {
    question: 'കുളത്തിലില്ല, കടലിലില്ല, കിണറ്റിലുണ്ട്; പക്ഷേ വെള്ളത്തിൽ ഇല്ല! എന്താണത്?',
    expectedAnswer: '‘കി’ എന്ന അക്ഷരം (കിണർ - The letter Ki)',
    aliases: ['കി', 'ki', 'ണ', 'ക്ഷ', 'letter', 'aksharam', 'അക്ഷരം'],
  },
  {
    question: 'വരുമ്പോൾ വെളുത്തിരിക്കും, പോകുമ്പോൾ കറുത്തിരിക്കും. എന്താണത്?',
    expectedAnswer: 'പകലും രാത്രിയും / മുടി (Day & Night / Hair)',
    aliases: ['മുടി', 'രാത്രി', 'പകൽ', 'mudi', 'hair', 'night', 'day'],
  },
  {
    question: 'മുറിക്കുന്തോറും വലുതാകുന്നത് എന്താണ്?',
    expectedAnswer: 'കുഴി (Hole / Pit)',
    aliases: ['കുഴി', 'kuzhi', 'kuli', 'kuyi', 'hole', 'pit'],
  },
  {
    question: 'നമ്മുടേതാണ്, പക്ഷേ നമ്മളേക്കാൾ കൂടുതൽ മറ്റുള്ളവരാണ് അത് ഉപയോഗിക്കുന്നത്. എന്താണ്?',
    expectedAnswer: 'നമ്മുടെ പേര് (Your Name)',
    aliases: ['പേര്', 'പേർ', 'peru', 'per', 'peeru', 'name', 'my name'],
  },
  {
    question: 'തനിയെ കത്തുകയും നമ്മളെ വെളിച്ചം കാണിക്കാൻ സ്വയം ഉരുകിത്തീരുകയും ചെയ്യുന്നത് എന്താണ്?',
    expectedAnswer: 'മെഴുകുതിരി (Candle)',
    aliases: ['മെഴുകുതിരി', 'തിരി', 'mezhukuthiri', 'mezhuguthiri', 'mezugudiri', 'melukuthiri', 'mezukuthiri', 'thiri', 'candle'],
  },
  {
    question: 'വലിയ കുടയുണ്ട്, പക്ഷേ മഴ നനഞ്ഞാൽ പിടിക്കാൻ പറ്റില്ല. കാട്ടിലും പറമ്പിലും കാണാം. എന്താണ്?',
    expectedAnswer: 'കൂൺ (Mushroom)',
    aliases: ['കൂൺ', 'koon', 'mushroom'],
  },
  {
    question: 'ഒറ്റക്കണ്ണുണ്ടെങ്കിലും ഒന്നും കാണാൻ പറ്റാത്തത് എന്താണ്?',
    expectedAnswer: 'സൂചി (Needle)',
    aliases: ['സൂചി', 'soochi', 'needle'],
  },
  {
    question: 'മൂക്കുണ്ട്, കണ്ണില്ല; ചിറകുണ്ട്, ജീവനില്ല. എന്താണിത്?',
    expectedAnswer: 'വിമാനം (Aeroplane)',
    aliases: ['വിമാനം', 'ഫ്ലൈറ്റ്', 'vimanam', 'aeroplane', 'airplane', 'plane', 'flight'],
  },
  {
    question: 'തിളപ്പിക്കുമ്പോൾ കൂടുതൽ കട്ടിയാകുന്ന ഭക്ഷണം എന്താണ്?',
    expectedAnswer: 'മുട്ട (Egg)',
    aliases: ['മുട്ട', 'mutta', 'egg'],
  },
  {
    question: 'മൂന്ന് കണ്ണുണ്ടെങ്കിലും ഒന്നും കാണാൻ പറ്റാത്ത പഴം ഏതാണ്?',
    expectedAnswer: 'തേങ്ങ (Coconut)',
    aliases: ['തേങ്ങ', 'നാളികേരം', 'thenga', 'nalikeram', 'coconut'],
  },
  {
    question: 'വാതിലുണ്ട്, ജനലില്ല; അകത്ത് വെളുപ്പും മഞ്ഞയും. എന്താണത്?',
    expectedAnswer: 'മുട്ട (Egg)',
    aliases: ['മുട്ട', 'mutta', 'egg'],
  },
  {
    question: 'എത്ര വെട്ടിയാലും ഒട്ടും ചോര വരാത്തതും എന്നാൽ കഷണങ്ങളാകുന്നതുമായ വസ്തു?',
    expectedAnswer: 'വെള്ളം / കേക്ക് / തടി (Water / Cake / Wood)',
    aliases: ['വെള്ളം', 'കേക്ക്', 'തടി', 'vellam', 'cake', 'wood', 'water'],
  },
  {
    question: 'ഒരു വീട്ടിൽ കയറാൻ ഒരു വഴി, പുറത്തിറങ്ങാൻ അഞ്ചു വഴി! എന്താണ്?',
    expectedAnswer: 'കയ്യുറ (Glove)',
    aliases: ['കയ്യുറ', 'ഗ്ലൗസ്', 'kayyura', 'glove', 'gloves'],
  },
  {
    question: 'രാത്രി വരും, പകൽ ഒളിക്കും; ആരും വിളിക്കാതെ തന്നെ ആകാശത്ത് നിറയും. ആരാണ്?',
    expectedAnswer: 'നക്ഷത്രം / ചന്ദ്രൻ (Star / Moon)',
    aliases: ['നക്ഷത്രം', 'നക്ഷത്രങ്ങൾ', 'ചന്ദ്രൻ', 'അമ്പിളി', 'nakshathram', 'chandran', 'star', 'stars', 'moon'],
  },
  {
    question: 'കാത്തിരുന്നാൽ കിട്ടും, പിടിക്കാൻ നോക്കിയാൽ കാണില്ല; എപ്പോഴും ചുറ്റുമുണ്ടാകും. എന്താണ്?',
    expectedAnswer: 'കാറ്റ് (Air / Wind)',
    aliases: ['കാറ്റ്', 'വായു', 'kattu', 'kaattu', 'air', 'wind'],
  },
  {
    question: 'രണ്ട് കൈകളും ഉണ്ടായിട്ടും ഒന്നും എടുക്കാൻ പറ്റാത്തത് എന്താണ്?',
    expectedAnswer: 'ഘടികാരം / ക്ലോക്ക് (Clock)',
    aliases: ['ഘടികാരം', 'ക്ലോക്ക്', 'വാച്ച്', 'clock', 'watch'],
  },
  {
    question: 'നീല കടലിൽ വെളുത്ത പഞ്ഞിപോലെ ഒഴുകുന്നത് എന്താണ്?',
    expectedAnswer: 'മേഘം (Cloud)',
    aliases: ['മേഘം', 'megham', 'cloud'],
  },
  {
    question: 'അടിമുതൽ മുടിവരെ ഒറ്റക്കാലിൽ നിൽക്കുന്നതും തണൽ തരുന്നതുമായ കൂട്ടുകാരൻ?',
    expectedAnswer: 'മരം (Tree)',
    aliases: ['മരം', 'വൃക്ഷം', 'maram', 'tree'],
  },
  {
    question: 'കറുത്ത ബോർഡിൽ വെളുത്ത വരകൾ വരയ്ക്കുന്ന ചെറിയ വടി?',
    expectedAnswer: 'ചോക്ക് (Chalk)',
    aliases: ['ചോക്ക്', 'chalk'],
  },
];

function normalizeAnswerText(val: string): string {
  return val
    .toLowerCase()
    .replace(/ൻ/g, 'ന്')
    .replace(/ൽ/g, 'ല്')
    .replace(/ൾ/g, 'ള്')
    .replace(/ർ/g, 'ര്')
    .replace(/ൺ/g, 'ണ്')
    .replace(/[()\[\]{}.,!?;:'"`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function manglishPhoneticKey(val: string): string {
  const base = normalizeAnswerText(val)
    .replace(/\s+/g, '')
    .replace(/[\u0d4d\u0d41]/g, ''); // strip virama & trailing short u differences in Malayalam

  // For Latin/Manglish strings, fold common phonetic variations:
  // zh/z/j, th/dh/t/d, kh/gh/k/g, ph/f/p, bh/b/p, ch/sh/s, w/v, repeated letters, e/i, o/u
  if (/^[a-z0-9]+$/.test(base)) {
    return base
      .replace(/zh/g, 'z')
      .replace(/sh/g, 's')
      .replace(/ch/g, 'c')
      .replace(/th/g, 'd')
      .replace(/dh/g, 'd')
      .replace(/kh/g, 'k')
      .replace(/gh/g, 'g')
      .replace(/bh/g, 'b')
      .replace(/ph/g, 'f')
      .replace(/w/g, 'v')
      .replace(/q/g, 'k')
      .replace(/z/g, 'l') // merges mezugu/meluku, nizhal/nijal/nilal cleanly
      .replace(/j/g, 'l')
      .replace(/t/g, 'd')
      .replace(/k/g, 'g')
      .replace(/p/g, 'b')
      .replace(/ee/g, 'i')
      .replace(/oo/g, 'u')
      .replace(/aa/g, 'a')
      .replace(/(.)\1+/g, '$1')
      .replace(/u$/, '');
  }

  return base;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function isApproximateMatch(userRaw: string, targetRaw: string): boolean {
  const normUser = normalizeAnswerText(userRaw);
  const normTarget = normalizeAnswerText(targetRaw);
  if (!normUser || !normTarget) return false;

  // 1. Direct exact or substring match
  if (normUser === normTarget) return true;
  if (normTarget.length >= 3 && normUser.includes(normTarget)) return true;

  // 2. Compare full string AND individual words in user answer against target
  const userTokens = [normUser, ...normUser.split(' ').filter((w) => w.length >= 2)];
  const targetPhonetic = manglishPhoneticKey(normTarget);

  for (const token of userTokens) {
    if (token === normTarget) return true;

    const tokenPhonetic = manglishPhoneticKey(token);
    if (tokenPhonetic && targetPhonetic && tokenPhonetic === targetPhonetic) {
      return true;
    }

    // Substring match on phonetic Manglish keys (e.g. "oru mezugudiri aan" contains "mezugudiri")
    if (
      targetPhonetic.length >= 4 &&
      tokenPhonetic.length >= targetPhonetic.length &&
      tokenPhonetic.includes(targetPhonetic)
    ) {
      return true;
    }

    // 3. Fuzzy edit-distance tolerance on both normalized and phonetic forms
    const maxLen = Math.max(token.length, normTarget.length);
    const minLen = Math.min(token.length, normTarget.length);
    if (minLen >= 4) {
      const allowedEdits = maxLen >= 8 ? 3 : maxLen >= 6 ? 2 : 1;
      if (levenshteinDistance(token, normTarget) <= allowedEdits) {
        return true;
      }
      if (
        tokenPhonetic.length >= 4 &&
        targetPhonetic.length >= 4 &&
        levenshteinDistance(tokenPhonetic, targetPhonetic) <=
          Math.max(1, Math.floor(Math.max(tokenPhonetic.length, targetPhonetic.length) * 0.25))
      ) {
        return true;
      }
    }
  }

  return false;
}

function splitCandidateAnswers(expectedAnswer: string): string[] {
  const cleaned = expectedAnswer
    .replace(/\([^)]*\)/g, (m) => ` / ${m.slice(1, -1)} `)
    .split(/[\/,|]+/)
    .map((s) => normalizeAnswerText(s))
    .filter(Boolean);
  const full = normalizeAnswerText(expectedAnswer);
  if (full && !cleaned.includes(full)) {
    cleaned.push(full);
  }
  return cleaned;
}

async function generateUniqueMalayalamKusruthi(
  existingQuestions: KusruthiQuestion[],
  callerKey?: string
): Promise<{ question: string; expectedAnswer: string } | null> {
  const globalUsedSet = new Set(
    existingQuestions.map((q) => normalizeAnswerText(q.question))
  );

  const globallyUnused = EASY_MALAYALAM_KUSRUTHI_POOL.filter(
    (item) => !globalUsedSet.has(normalizeAnswerText(item.question))
  );
  if (globallyUnused.length > 0) {
    const pick = globallyUnused[Math.floor(Math.random() * globallyUnused.length)];
    return {
      question: pick.question,
      expectedAnswer: pick.expectedAnswer,
    };
  }

  if (callerKey) {
    const callerLower = callerKey.trim().toLowerCase();
    const callerUsedSet = new Set(
      existingQuestions
        .filter((q) => q.assignedToAdmissionNo.trim().toLowerCase() === callerLower)
        .map((q) => normalizeAnswerText(q.question))
    );
    const callerUnused = EASY_MALAYALAM_KUSRUTHI_POOL.filter(
      (item) => !callerUsedSet.has(normalizeAnswerText(item.question))
    );
    if (callerUnused.length > 0) {
      const pick = callerUnused[Math.floor(Math.random() * callerUnused.length)];
      return {
        question: pick.question,
        expectedAnswer: pick.expectedAnswer,
      };
    }

    const recentCallerSet = new Set(
      existingQuestions
        .filter((q) => q.assignedToAdmissionNo.trim().toLowerCase() === callerLower)
        .slice(0, 8)
        .map((q) => normalizeAnswerText(q.question))
    );
    const nonRecent = EASY_MALAYALAM_KUSRUTHI_POOL.filter(
      (item) => !recentCallerSet.has(normalizeAnswerText(item.question))
    );
    const pool = nonRecent.length > 0 ? nonRecent : EASY_MALAYALAM_KUSRUTHI_POOL;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return {
      question: pick.question,
      expectedAnswer: pick.expectedAnswer,
    };
  }

  const pick =
    EASY_MALAYALAM_KUSRUTHI_POOL[
      Math.floor(Math.random() * EASY_MALAYALAM_KUSRUTHI_POOL.length)
    ];
  return {
    question: pick.question,
    expectedAnswer: pick.expectedAnswer,
  };
}

async function evaluateKusruthiAnswer(
  question: string,
  expectedAnswer: string,
  submittedAnswer: string
): Promise<{ isCorrect: boolean; feedback: string }> {
  const normUser = normalizeAnswerText(submittedAnswer);
  if (!normUser) {
    return { isCorrect: false, feedback: 'ദയവായി ഒരു ഉത്തരം എഴുതുക (Please write an answer first).' };
  }

  const poolMatch = EASY_MALAYALAM_KUSRUTHI_POOL.find(
    (p) => normalizeAnswerText(p.question) === normalizeAnswerText(question)
  );
  if (poolMatch) {
    for (const alias of poolMatch.aliases) {
      if (isApproximateMatch(submittedAnswer, alias)) {
        return {
          isCorrect: true,
          feedback: 'ശരിയുത്തരം! +1 മാർക്ക് ലഭിച്ചു.',
        };
      }
    }
  }

  const candidates = splitCandidateAnswers(expectedAnswer);
  for (const cand of candidates) {
    if (isApproximateMatch(submittedAnswer, cand)) {
      return {
        isCorrect: true,
        feedback: 'ശരിയുത്തരം! +1 മാർക്ക് ലഭിച്ചു.',
      };
    }
  }

  return {
    isCorrect: false,
    feedback: 'ഉത്തരം ശരിയല്ല. ശരിയായ ഉത്തരം താഴെ കാണാം.',
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const session = verifyToken(token);
  if (!session) {
    res.status(401).json({ error: 'Session expired. Please log in again.' });
    return;
  }
  req.session = session;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.session || req.session.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    next();
  });
}

function requireStudent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.session || req.session.role !== 'student' || !req.session.admissionNo) {
      res.status(403).json({ error: 'Student access required.' });
      return;
    }
    next();
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    if (MONGODB_URI && !mongoDb && !mongoConnectPromise) {
      void getMongoDb();
    }
    res.json({
      ok: true,
      storage: mongoDb ? 'mongodb' : 'local',
      mongoConfigured: Boolean(MONGODB_URI),
    });
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
    const origin = (process.env.APP_URL || '').trim() || `${proto}://${host}`;
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
    const origin = (process.env.APP_URL || '').trim() || `${proto}://${host}`;
    const today = new Date().toISOString().split('T')[0];
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        `  <url>\n` +
        `    <loc>${origin}/</loc>\n` +
        `    <lastmod>${today}</lastmod>\n` +
        `    <changefreq>daily</changefreq>\n` +
        `    <priority>1.0</priority>\n` +
        `  </url>\n` +
        `</urlset>\n`
    );
  });

  app.get('/api/portal/public-theme', async (_req: Request, res: Response) => {
    try {
      const store = await getStore();
      res.json({
        ok: true,
        siteCustomization: store.siteCustomization,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load portal appearance.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const enteredAdmission =
        typeof body.admissionNo === 'string' ? body.admissionNo.trim() : '';
      const enteredPassword =
        typeof body.password === 'string' ? body.password.trim() : '';

      if (!enteredAdmission && !enteredPassword) {
        res.status(400).json({
          error: 'Please enter Admission No & Password, or Admin Password.',
        });
        return;
      }

      const store = await getStore();
      const activeAdminKey = store.adminKey.trim() || DEFAULT_ADMIN_KEY;

      // Admin login: blank Admission No + Admin Password, ADMIN + Password, or legacy key-in-first-field
      if (!enteredAdmission) {
        if (!safeStringEqual(enteredPassword, activeAdminKey)) {
          res.status(401).json({ error: 'Incorrect Admin Password.' });
          return;
        }
        const token = signToken({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
        res.json({
          role: 'admin',
          token,
          portalData: sanitizeForAdmin(store, false),
        });
        return;
      }

      if (enteredAdmission.toUpperCase() === 'ADMIN') {
        if (!enteredPassword) {
          res.status(400).json({ error: 'Please enter the Admin Password.' });
          return;
        }
        if (!safeStringEqual(enteredPassword, activeAdminKey)) {
          res.status(401).json({ error: 'Incorrect Admin Password.' });
          return;
        }
        const token = signToken({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
        res.json({
          role: 'admin',
          token,
          portalData: sanitizeForAdmin(store, false),
        });
        return;
      }

      if (!enteredPassword && safeStringEqual(enteredAdmission, activeAdminKey)) {
        const token = signToken({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
        res.json({
          role: 'admin',
          token,
          portalData: sanitizeForAdmin(store, false),
        });
        return;
      }

      // Student login
      const matchedStudent = store.admissionNumbers.find(
        (item) => item.admissionNo.trim().toLowerCase() === enteredAdmission.toLowerCase()
      );

      if (!matchedStudent) {
        res.status(401).json({ error: 'Invalid Admission No or Password. Please try again.' });
        return;
      }

      if (!enteredPassword) {
        res.status(400).json({ error: 'Please enter your Password for this Admission No.' });
        return;
      }

      if (!safeStringEqual(enteredPassword, matchedStudent.password)) {
        res.status(401).json({ error: 'Incorrect Password for this Admission No.' });
        return;
      }

      const token = signToken({
        role: 'student',
        admissionNo: matchedStudent.admissionNo,
        exp: Date.now() + TOKEN_TTL_MS,
      });

      res.json({
        role: 'student',
        token,
        student: { ...matchedStudent, password: '' },
        portalData: sanitizeForStudent(store, matchedStudent.admissionNo),
      });
    } catch {
      res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  app.get('/api/portal/state', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const store = await getStore();
      const session = req.session!;

      if (session.role === 'admin') {
        res.json({
          role: 'admin',
          portalData: sanitizeForAdmin(store, false),
        });
        return;
      }

      const student = store.admissionNumbers.find(
        (item) =>
          item.admissionNo.trim().toLowerCase() ===
          (session.admissionNo || '').trim().toLowerCase()
      );

      if (!student) {
        res.status(401).json({ error: 'Account removed or unavailable.' });
        return;
      }

      res.json({
        role: 'student',
        student: { ...student, password: '' },
        portalData: sanitizeForStudent(store, student.admissionNo),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load portal state.' });
    }
  });

  app.get('/api/portal/media', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const store = await getStore();
      const session = req.session!;
      const isStudent = session.role === 'student';

      const ownerType = typeof req.query.ownerType === 'string' ? req.query.ownerType.trim() : '';
      const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId.trim() : '';
      const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : '';
      const sectionId = typeof req.query.sectionId === 'string' ? req.query.sectionId.trim() : '';

      if (ownerType === 'maths') {
        if (isStudent && store.hiddenSubjects.maths) {
          res.status(403).json({ error: 'This subject is hidden.' });
          return;
        }
        const unit = store.maths.find((u) => u.id === ownerId);
        if (!unit || (isStudent && unit.hidden)) {
          res.status(404).json({ error: 'Maths unit not found.' });
          return;
        }
        res.json({ ok: true, photos: unit.photos || [] });
        return;
      }

      if (ownerType === 'maths-solution') {
        if (isStudent && store.hiddenSubjects.maths) {
          res.status(403).json({ error: 'This subject is hidden.' });
          return;
        }
        const unit = store.maths.find((u) => u.id === ownerId);
        if (!unit || (isStudent && unit.hidden)) {
          res.status(404).json({ error: 'Maths unit not found.' });
          return;
        }
        res.json({ ok: true, photos: unit.solutionPhotos || [] });
        return;
      }

      if (ownerType === 'english') {
        if (isStudent && store.hiddenSubjects.english) {
          res.status(403).json({ error: 'This subject is hidden.' });
          return;
        }
        const chapter = store.english.find((c) => c.id === ownerId);
        if (!chapter || (isStudent && chapter.hidden)) {
          res.status(404).json({ error: 'English chapter not found.' });
          return;
        }
        res.json({ ok: true, photos: chapter.photos || [] });
        return;
      }

      if (ownerType === 'adab') {
        if (isStudent && store.hiddenSubjects.adab) {
          res.status(403).json({ error: 'This subject is hidden.' });
          return;
        }
        const chapter = store.adabChapters.find((c) => c.id === ownerId);
        if (!chapter || (isStudent && chapter.hidden)) {
          res.status(404).json({ error: 'Adab chapter not found.' });
          return;
        }
        res.json({ ok: true, photos: chapter.photos || [] });
        return;
      }

      if (ownerType === 'custom') {
        if (isStudent && store.hiddenSubjects.custom?.[subjectId]) {
          res.status(403).json({ error: 'This subject is hidden.' });
          return;
        }
        const subj = store.customSubjects.find((s) => s.id === subjectId);
        const sec = subj?.sections.find((item) => item.id === sectionId);
        if (!sec || (isStudent && sec.hidden)) {
          res.status(404).json({ error: 'Chapter not found.' });
          return;
        }
        res.json({ ok: true, photos: sec.photos || [] });
        return;
      }

      res.status(400).json({ error: 'Invalid media query parameters.' });
    } catch {
      res.status(500).json({ error: 'Unable to load chapter pages.' });
    }
  });

  app.get(
    '/api/admin/database',
    requireAdmin,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const store = await getStore();
        const groups = [
          {
            collectionName: 'portal_admissions',
            label: 'Students & Passwords',
            records: store.admissionNumbers.map((a) => ({
              id: a.admissionNo,
              fields: {
                admissionNo: a.admissionNo,
                studentName: a.studentName || '',
                className: a.className || '',
                phone: a.phone || '',
                bio: a.bio || '',
                password: '••••••',
                passwordUpdatedAt: a.passwordUpdatedAt || '',
                kusruthiMarks: a.kusruthiMarks || 0,
                allowMessage: Boolean(a.allowMessage),
                hasProfilePhoto: Boolean(a.profilePhoto),
              },
            })),
          },
          {
            collectionName: 'maths_units',
            label: 'Maths Units',
            records: store.maths.map((u) => ({
              id: u.id,
              fields: {
                unitLabel: u.unitLabel,
                title: u.title,
                category: u.category,
                pdfName: u.pdfName || '',
                pdfPagesCount: u.photos?.length || 0,
                solutionPdfName: u.solutionPdfName || '',
                solutionPagesCount: u.solutionPhotos?.length || 0,
                solutionQuestionsCount: u.figureItOutQuestions.length,
                hidden: Boolean(u.hidden),
              },
            })),
          },
          {
            collectionName: 'english_chapters',
            label: 'English Chapters',
            records: store.english.map((c) => ({
              id: c.id,
              fields: {
                chapterLabel: c.chapterLabel,
                title: c.title,
                pdfName: c.pdfName || '',
                pdfPagesCount: c.photos?.length || 0,
                wordMeaningsCount: c.wordMeanings.length,
                phrasesCount: c.phrases?.length || 0,
                hidden: Boolean(c.hidden),
              },
            })),
          },
          {
            collectionName: 'adab_chapters',
            label: 'Adab Chapters (PDF)',
            records: store.adabChapters.map((ch) => ({
              id: ch.id,
              fields: {
                chapterNumber: ch.chapterNumber,
                chapterLabel: ch.chapterLabel,
                title: ch.title,
                pdfName: ch.pdfName || '',
                pagesCount: ch.photos.length,
                hidden: Boolean(ch.hidden),
              },
            })),
          },
          {
            collectionName: 'custom_subjects',
            label: 'Custom Subjects (Science & More)',
            records: store.customSubjects.map((s) => ({
              id: s.id,
              fields: {
                name: s.name,
                hidden: Boolean(store.hiddenSubjects.custom?.[s.id]),
                chaptersCount: s.sections.length,
                chapters: s.sections.map((sec) => ({
                  id: sec.id,
                  label: sec.label,
                  title: sec.title,
                  pdfName: sec.pdfName || '',
                  pagesCount: sec.photos?.length || 0,
                  hidden: Boolean(sec.hidden),
                })),
              },
            })),
          },
          {
            collectionName: 'kusruthi_questions',
            label: 'MIND YOU LOGIC Quiz',
            records: store.kusruthiQuestions.map((q) => ({
              id: q.id,
              fields: {
                assignedToAdmissionNo: q.assignedToAdmissionNo,
                question: q.question,
                expectedAnswer: q.expectedAnswer,
                status: q.status,
                submittedAnswer: q.submittedAnswer || '',
                createdAt: q.createdAt,
              },
            })),
          },
          {
            collectionName: 'admin_messages',
            label: 'Admin Messages',
            records: store.messages.map((m) => ({
              id: m.id,
              fields: {
                title: m.title,
                body: m.body,
                audience: m.audience,
                targetAdmissionNo: m.targetAdmissionNo || '',
                time: m.time,
              },
            })),
          },
          {
            collectionName: 'student_messages',
            label: 'Student Messages',
            records: store.studentMessages.map((m) => ({
              id: m.id,
              fields: {
                admissionNo: m.admissionNo,
                studentName: m.studentName,
                title: m.title,
                body: m.body,
                time: m.time,
              },
            })),
          },
          {
            collectionName: 'portal_settings',
            label: 'Portal Settings & Admin',
            records: [
              {
                id: 'main',
                fields: {
                  storageEngine: mongoDb ? 'MongoDB + Local Backup' : 'Local Server Store',
                  portalName: store.siteCustomization.portalName,
                  adminName: store.adminProfile.displayName,
                  adminRole: store.adminProfile.roleTitle || 'Administrator',
                  adminKey: '••••••',
                  hiddenSubjects: store.hiddenSubjects,
                  updatedAt: store.siteCustomization.updatedAt || '',
                },
              },
            ],
          },
        ];

        res.json({
          ok: true,
          storageEngine: mongoDb ? 'MongoDB' : 'Local Server Database',
          groups,
        });
      } catch {
        res.status(500).json({ error: 'Unable to read database collections.' });
      }
    }
  );

  app.post(
    '/api/admin/reveal-passwords',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const password = typeof body.password === 'string' ? body.password.trim() : '';
        const store = await getStore();
        const activeAdminKey = store.adminKey.trim() || DEFAULT_ADMIN_KEY;

        if (!password || !safeStringEqual(password, activeAdminKey)) {
          res.status(401).json({ error: 'Incorrect Admin Password.' });
          return;
        }

        const passwordsByAdmission: Record<string, string> = {};
        store.admissionNumbers.forEach((item) => {
          passwordsByAdmission[item.admissionNo] = item.password;
        });

        res.json({
          adminKey: store.adminKey,
          passwordsByAdmission,
          portalData: sanitizeForAdmin(store, false),
        });
      } catch {
        res.status(500).json({ error: 'Unable to verify password.' });
      }
    }
  );

  app.put('/api/admin/data', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if (!body.portalData || typeof body.portalData !== 'object') {
        res.status(400).json({ error: 'Invalid portal data payload.' });
        return;
      }

      const currentStore = await getStore();
      const incoming = normalizePortalData(body.portalData);
      const nowLabel = new Date().toLocaleString();

      const existingMap = new Map<string, AdmissionRecord>();
      currentStore.admissionNumbers.forEach((item) => {
        existingMap.set(item.admissionNo.trim().toLowerCase(), item);
      });

      const mergedAdmissions: AdmissionRecord[] = [];
      for (const item of incoming.admissionNumbers) {
        const key = item.admissionNo.trim().toLowerCase();
        const existing = existingMap.get(key);
        const existingPass = existing?.password;
        const nextPass = item.password.trim();

        if (!nextPass) {
          if (!existingPass) {
            res.status(400).json({
              error: `Password cannot be empty for Admission No "${item.admissionNo}".`,
            });
            return;
          }
          mergedAdmissions.push({
            ...item,
            password: existingPass,
            passwordUpdatedAt: item.passwordUpdatedAt || existing?.passwordUpdatedAt || '',
          });
        } else {
          const passwordChanged = existingPass !== nextPass;
          mergedAdmissions.push({
            ...item,
            password: nextPass,
            passwordUpdatedAt: passwordChanged
              ? nowLabel
              : item.passwordUpdatedAt || existing?.passwordUpdatedAt || '',
          });
        }
      }

      const nextAdminKey = incoming.adminKey.trim() || currentStore.adminKey;
      const adminPassChanged =
        Boolean(incoming.adminKey.trim()) && incoming.adminKey.trim() !== currentStore.adminKey;

      const existingPhotoDataById = new Map<string, string>();
      currentStore.maths.forEach((u) => {
        (u.photos || []).forEach((p) => {
          if (p.imageData) existingPhotoDataById.set(p.id, p.imageData);
        });
        (u.solutionPhotos || []).forEach((p) => {
          if (p.imageData) existingPhotoDataById.set(p.id, p.imageData);
        });
      });
      currentStore.english.forEach((c) =>
        (c.photos || []).forEach((p) => {
          if (p.imageData) existingPhotoDataById.set(p.id, p.imageData);
        })
      );
      currentStore.adabChapters.forEach((ch) =>
        ch.photos.forEach((p) => {
          if (p.imageData) existingPhotoDataById.set(p.id, p.imageData);
        })
      );
      currentStore.customSubjects.forEach((s) =>
        s.sections.forEach((sec) =>
          (sec.photos || []).forEach((p) => {
            if (p.imageData) existingPhotoDataById.set(p.id, p.imageData);
          })
        )
      );
      currentStore.adabPhotos.forEach((p) => {
        if (p.imageData) existingPhotoDataById.set(p.id, p.imageData);
      });

      const mergedStore: PortalData = {
        ...incoming,
        maths: incoming.maths.map((u) => ({
          ...u,
          photos: hydrateIncomingPhotosWithExisting(u.photos, existingPhotoDataById),
          solutionPhotos: hydrateIncomingPhotosWithExisting(
            u.solutionPhotos,
            existingPhotoDataById
          ),
        })),
        english: incoming.english.map((c) => ({
          ...c,
          photos: hydrateIncomingPhotosWithExisting(c.photos, existingPhotoDataById),
        })),
        adabChapters: incoming.adabChapters.map((ch) => ({
          ...ch,
          photos: hydrateIncomingPhotosWithExisting(ch.photos, existingPhotoDataById),
        })),
        customSubjects: incoming.customSubjects.map((s) => ({
          ...s,
          sections: s.sections.map((sec) => ({
            ...sec,
            photos: hydrateIncomingPhotosWithExisting(sec.photos, existingPhotoDataById),
          })),
        })),
        adabPhotos: incoming.adabPhotos
          .map((p) => ({
            ...p,
            imageData: p.imageData || existingPhotoDataById.get(p.id) || '',
          }))
          .filter((p) => Boolean(p.imageData)),
        admissionNumbers: mergedAdmissions,
        adminKey: nextAdminKey,
        adminProfile: {
          ...incoming.adminProfile,
          passwordUpdatedAt: adminPassChanged
            ? nowLabel
            : incoming.adminProfile.passwordUpdatedAt || currentStore.adminProfile.passwordUpdatedAt || '',
        },
        scienceSeeded: true,
      };

      const saved = await saveStore(mergedStore);
      res.json({
        ok: true,
        portalData: sanitizeForAdmin(saved, false),
      });
    } catch {
      res.status(500).json({ error: 'Failed to save changes to database.' });
    }
  });

  // ==================== SELF-SERVICE PROFILE & PASSWORD UPDATES (SAVED IN ADMIN & DB) ====================
  app.put(
    '/api/account/profile',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const payload = req.body && typeof req.body === 'object' ? req.body : {};
        const store = await getStore();
        const session = req.session!;
        const nowLabel = new Date().toLocaleString();

        const rawName =
          typeof payload.displayName === 'string'
            ? payload.displayName.trim().slice(0, 80)
            : typeof payload.studentName === 'string'
            ? payload.studentName.trim().slice(0, 80)
            : '';
        const rawSubtitle =
          typeof payload.className === 'string'
            ? payload.className.trim().slice(0, 60)
            : typeof payload.roleTitle === 'string'
            ? payload.roleTitle.trim().slice(0, 60)
            : '';
        const rawPhone = typeof payload.phone === 'string' ? payload.phone.trim().slice(0, 30) : '';
        const rawBio = typeof payload.bio === 'string' ? payload.bio.trim().slice(0, 240) : '';

        let nextPhoto = '';
        if (typeof payload.profilePhoto === 'string' && payload.profilePhoto.trim()) {
          nextPhoto = sanitizeProfilePhotoDataUrl(payload.profilePhoto);
          if (!nextPhoto) {
            res.status(400).json({
              error: 'Profile photo must be a valid image under 300 KB.',
            });
            return;
          }
        }

        if (session.role === 'admin') {
          const nextAdminProfile: AdminProfile = {
            ...store.adminProfile,
            displayName: rawName || 'Admin',
            roleTitle: rawSubtitle || 'Administrator',
            phone: rawPhone,
            bio: rawBio,
            profilePhoto: nextPhoto,
            profileUpdatedAt: nowLabel,
          };

          const saved = await saveStore({
            ...store,
            adminProfile: nextAdminProfile,
          });

          res.json({
            ok: true,
            role: 'admin',
            portalData: sanitizeForAdmin(saved, false),
          });
          return;
        }

        const targetLower = (session.admissionNo || '').trim().toLowerCase();
        const studentIdx = store.admissionNumbers.findIndex(
          (item) => item.admissionNo.trim().toLowerCase() === targetLower
        );

        if (studentIdx === -1) {
          res.status(401).json({ error: 'Student account not found.' });
          return;
        }

        const updatedAdmissions = store.admissionNumbers.map((item, idx) =>
          idx === studentIdx
            ? {
                ...item,
                studentName: rawName,
                className: rawSubtitle,
                phone: rawPhone,
                bio: rawBio,
                profilePhoto: nextPhoto,
                profileUpdatedAt: nowLabel,
              }
            : item
        );

        const saved = await saveStore({
          ...store,
          admissionNumbers: updatedAdmissions,
        });

        const updatedStudent = saved.admissionNumbers[studentIdx];
        res.json({
          ok: true,
          role: 'student',
          student: { ...updatedStudent, password: '' },
          portalData: sanitizeForStudent(saved, updatedStudent.admissionNo),
        });
      } catch {
        res.status(500).json({ error: 'Failed to save profile changes.' });
      }
    }
  );

  app.put(
    '/api/account/password',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const payload = req.body && typeof req.body === 'object' ? req.body : {};
        const currentPassword =
          typeof payload.currentPassword === 'string' ? payload.currentPassword.trim() : '';
        const newPassword =
          typeof payload.newPassword === 'string' ? payload.newPassword.trim() : '';

        if (!currentPassword) {
          res.status(400).json({ error: 'Please enter your current password.' });
          return;
        }
        if (!newPassword) {
          res.status(400).json({ error: 'Please enter a new password.' });
          return;
        }
        if (newPassword.length > 128) {
          res.status(400).json({ error: 'Password must be 128 characters or fewer.' });
          return;
        }

        const store = await getStore();
        const session = req.session!;
        const nowLabel = new Date().toLocaleString();

        if (session.role === 'admin') {
          const activeAdminKey = store.adminKey.trim() || DEFAULT_ADMIN_KEY;
          if (!safeStringEqual(currentPassword, activeAdminKey)) {
            res.status(401).json({ error: 'Current Admin password is incorrect.' });
            return;
          }

          const saved = await saveStore({
            ...store,
            adminKey: newPassword,
            adminProfile: {
              ...store.adminProfile,
              passwordUpdatedAt: nowLabel,
            },
          });

          res.json({
            ok: true,
            role: 'admin',
            portalData: sanitizeForAdmin(saved, false),
          });
          return;
        }

        const targetLower = (session.admissionNo || '').trim().toLowerCase();
        const studentIdx = store.admissionNumbers.findIndex(
          (item) => item.admissionNo.trim().toLowerCase() === targetLower
        );

        if (studentIdx === -1) {
          res.status(401).json({ error: 'Student account not found.' });
          return;
        }

        const student = store.admissionNumbers[studentIdx];
        if (!safeStringEqual(currentPassword, student.password)) {
          res.status(401).json({ error: 'Current password is incorrect.' });
          return;
        }

        const updatedAdmissions = store.admissionNumbers.map((item, idx) =>
          idx === studentIdx
            ? {
                ...item,
                password: newPassword,
                passwordUpdatedAt: nowLabel,
              }
            : item
        );

        const saved = await saveStore({
          ...store,
          admissionNumbers: updatedAdmissions,
        });

        const updatedStudent = saved.admissionNumbers[studentIdx];
        res.json({
          ok: true,
          role: 'student',
          student: { ...updatedStudent, password: '' },
          portalData: sanitizeForStudent(saved, updatedStudent.admissionNo),
        });
      } catch {
        res.status(500).json({ error: 'Failed to update password.' });
      }
    }
  );

  app.post(
    '/api/student/messages',
    requireStudent,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const store = await getStore();
        const session = req.session!;
        const student = store.admissionNumbers.find(
          (item) =>
            item.admissionNo.trim().toLowerCase() ===
            (session.admissionNo || '').trim().toLowerCase()
        );

        if (!student) {
          res.status(401).json({ error: 'Student account not found.' });
          return;
        }

        if (!student.allowMessage) {
          res.status(403).json({
            error: 'Admin has not allowed messaging for your Admission No yet.',
          });
          return;
        }

        const payload = req.body && typeof req.body === 'object' ? req.body : {};
        const rawTitle =
          typeof payload.title === 'string' ? payload.title.trim() : '';
        const rawBody =
          typeof payload.body === 'string' ? payload.body.trim() : '';

        if (!rawBody) {
          res.status(400).json({ error: 'Please enter your message for Admin.' });
          return;
        }

        const nextMessage: StudentMessage = {
          id: `smsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          admissionNo: student.admissionNo,
          studentName: student.studentName || '',
          title: (rawTitle || 'Student Message').slice(0, 150),
          body: rawBody.slice(0, 2000),
          time: new Date().toLocaleString(),
        };

        const saved = await saveStore({
          ...store,
          studentMessages: [nextMessage, ...store.studentMessages],
        });

        res.json({
          ok: true,
          portalData: sanitizeForStudent(saved, student.admissionNo),
        });
      } catch {
        res.status(500).json({ error: 'Failed to send message.' });
      }
    }
  );

  // ==================== KUSRUTHI QUESTIONS (1 QUESTION PER PERSON) ====================
  const getCallerKusruthiKey = (session: NonNullable<AuthenticatedRequest['session']>): string => {
    if (session.role === 'student' && session.admissionNo) {
      return session.admissionNo.trim();
    }
    return 'ADMIN';
  };

  const getCallerMarks = (store: PortalData, callerKey: string): number => {
    const rec = store.admissionNumbers.find(
      (item) => item.admissionNo.trim().toLowerCase() === callerKey.toLowerCase()
    );
    return rec?.kusruthiMarks || 0;
  };

  app.get(
    '/api/kusruthi/current',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const store = await getStore();
        if (store.hiddenSubjects.outOfSyllabus || store.hiddenSubjects.kusruthiQuestions) {
          res.status(403).json({
            error: 'Kusruthi Questions is currently hidden by the administrator.',
          });
          return;
        }
        const callerKey = getCallerKusruthiKey(req.session!);
        const callerLower = callerKey.toLowerCase();
        const mine = store.kusruthiQuestions.filter(
          (q) => q.assignedToAdmissionNo.trim().toLowerCase() === callerLower
        );
        const active = mine.find((q) => q.status === 'active') || null;
        const history = mine.filter((q) => q.status !== 'active').slice(0, 20);
        res.json({
          question: active ? { ...active, expectedAnswer: '' } : null,
          history,
          marks: getCallerMarks(store, callerKey),
        });
      } catch {
        res.status(500).json({ error: 'Unable to load Kusruthi question.' });
      }
    }
  );

  app.post(
    '/api/kusruthi/next',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const store = await getStore();
        if (store.hiddenSubjects.outOfSyllabus || store.hiddenSubjects.kusruthiQuestions) {
          res.status(403).json({
            error: 'Kusruthi Questions is currently hidden by the administrator.',
          });
          return;
        }
        const callerKey = getCallerKusruthiKey(req.session!);
        const callerLower = callerKey.toLowerCase();
        const existingActive = store.kusruthiQuestions.find(
          (q) =>
            q.assignedToAdmissionNo.trim().toLowerCase() === callerLower &&
            q.status === 'active'
        );

        if (existingActive) {
          const history = store.kusruthiQuestions
            .filter(
              (q) =>
                q.assignedToAdmissionNo.trim().toLowerCase() === callerLower &&
                q.status !== 'active'
            )
            .slice(0, 20);
          res.json({
            question: { ...existingActive, expectedAnswer: '' },
            history,
            marks: getCallerMarks(store, callerKey),
          });
          return;
        }

        const generated = await generateUniqueMalayalamKusruthi(
          store.kusruthiQuestions,
          callerKey
        );
        if (!generated) {
          res.status(503).json({
            error: 'Could not prepare a fresh Kusruthi question right now. Please try again.',
          });
          return;
        }

        const nextQuestion: KusruthiQuestion = {
          id: `kq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          question: generated.question,
          expectedAnswer: generated.expectedAnswer,
          assignedToAdmissionNo: callerKey,
          status: 'active',
          createdAt: new Date().toLocaleString(),
        };

        const saved = await saveStore({
          ...store,
          kusruthiQuestions: [nextQuestion, ...store.kusruthiQuestions],
        });

        const history = saved.kusruthiQuestions
          .filter(
            (q) =>
              q.assignedToAdmissionNo.trim().toLowerCase() === callerLower &&
              q.status !== 'active'
          )
          .slice(0, 20);

        res.json({
          question: { ...nextQuestion, expectedAnswer: '' },
          history,
          marks: getCallerMarks(saved, callerKey),
        });
      } catch {
        res.status(500).json({ error: 'Unable to fetch a new Kusruthi question.' });
      }
    }
  );

  app.post(
    '/api/kusruthi/answer',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const store = await getStore();
        if (store.hiddenSubjects.outOfSyllabus || store.hiddenSubjects.kusruthiQuestions) {
          res.status(403).json({
            error: 'Kusruthi Questions is currently hidden by the administrator.',
          });
          return;
        }

        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const questionId = typeof body.questionId === 'string' ? body.questionId.trim() : '';
        const submittedAnswer =
          typeof body.answer === 'string' ? body.answer.trim().slice(0, 500) : '';

        if (!questionId || !submittedAnswer) {
          res.status(400).json({ error: 'Please write your answer first.' });
          return;
        }

        const callerKey = getCallerKusruthiKey(req.session!);
        const callerLower = callerKey.toLowerCase();

        const targetQ = store.kusruthiQuestions.find(
          (q) =>
            q.id === questionId &&
            q.assignedToAdmissionNo.trim().toLowerCase() === callerLower
        );

        if (!targetQ) {
          res.status(404).json({ error: 'Question not found for your account.' });
          return;
        }

        if (targetQ.status !== 'active') {
          res.status(409).json({
            error: 'This question has already been answered.',
            question: targetQ,
            marks: getCallerMarks(store, callerKey),
          });
          return;
        }

        const evaluation = await evaluateKusruthiAnswer(
          targetQ.question,
          targetQ.expectedAnswer,
          submittedAnswer
        );

        const updatedQ: KusruthiQuestion = {
          ...targetQ,
          status: evaluation.isCorrect ? 'correct' : 'wrong',
          submittedAnswer,
          answeredAt: new Date().toLocaleString(),
        };

        const updatedAdmissions = store.admissionNumbers.map((rec) => {
          if (
            evaluation.isCorrect &&
            req.session!.role === 'student' &&
            rec.admissionNo.trim().toLowerCase() === callerLower
          ) {
            return {
              ...rec,
              kusruthiMarks: (rec.kusruthiMarks || 0) + 1,
            };
          }
          return rec;
        });

        const updatedQuestionsList = store.kusruthiQuestions.map((q) =>
          q.id === targetQ.id ? updatedQ : q
        );

        let nextQuestion: KusruthiQuestion | null =
          updatedQuestionsList.find(
            (q) =>
              q.assignedToAdmissionNo.trim().toLowerCase() === callerLower &&
              q.status === 'active'
          ) || null;

        if (!nextQuestion) {
          const generatedNext = await generateUniqueMalayalamKusruthi(
            updatedQuestionsList,
            callerKey
          );
          if (generatedNext) {
            nextQuestion = {
              id: `kq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              question: generatedNext.question,
              expectedAnswer: generatedNext.expectedAnswer,
              assignedToAdmissionNo: callerKey,
              status: 'active',
              createdAt: new Date().toLocaleString(),
            };
          }
        }

        const questionsToSave =
          nextQuestion && !updatedQuestionsList.some((q) => q.id === nextQuestion!.id)
            ? [nextQuestion, ...updatedQuestionsList]
            : updatedQuestionsList;

        const saved = await saveStore({
          ...store,
          admissionNumbers: updatedAdmissions,
          kusruthiQuestions: questionsToSave,
        });

        const history = saved.kusruthiQuestions
          .filter(
            (q) =>
              q.assignedToAdmissionNo.trim().toLowerCase() === callerLower &&
              q.status !== 'active'
          )
          .slice(0, 20);

        res.json({
          isCorrect: evaluation.isCorrect,
          feedback: evaluation.feedback,
          question: updatedQ,
          nextQuestion: nextQuestion ? { ...nextQuestion, expectedAnswer: '' } : null,
          history,
          marks: getCallerMarks(saved, callerKey),
        });
      } catch {
        res.status(500).json({ error: 'Unable to check answer right now.' });
      }
    }
  );

  // ==================== ENGLISH WITH PICTURES DATABASE PROGRESS ====================
  app.get(
    '/api/english-course/progress',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const callerKey = getCallerKusruthiKey(req.session!);
        const progress = await getEnglishProgress(callerKey);
        res.json({ progress });
      } catch {
        res.status(500).json({ error: 'Unable to load English course progress.' });
      }
    }
  );

  app.put(
    '/api/english-course/progress',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const callerKey = getCallerKusruthiKey(req.session!);
        const payload = req.body && typeof req.body === 'object' ? req.body : {};
        const nextProgress = sanitizeEnglishProgress(payload.progress ?? payload);
        const saved = await saveEnglishProgress(callerKey, nextProgress);
        res.json({ ok: true, progress: saved });
      } catch {
        res.status(500).json({ error: 'Unable to save English course progress.' });
      }
    }
  );

  const server = http.createServer(app);

  if (IS_PRODUCTION) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: { server } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Study Portal server running on http://0.0.0.0:${PORT}`);
    // Attempt eager MongoDB connection & initial seed in background without blocking PORT bind
    void getStore().catch(() => {});
  });

  const closeGracefully = async () => {
    server.close();
    if (mongoClient) {
      await mongoClient.close().catch(() => {});
    }
    process.exit(0);
  };
  process.on('SIGTERM', () => {
    void closeGracefully();
  });
  process.on('SIGINT', () => {
    void closeGracefully();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
