export interface FioQuestion {
  question: string;
  answer: string;
}

export interface MathsUnitPhoto {
  id: string;
  title?: string;
  caption?: string;
  imageData: string;
}

export interface MathsUnit {
  id: string;
  unitLabel: string;
  title: string;
  category: string;
  tag: string;
  summary: string;
  notes: string;
  pdfName?: string;
  photos?: MathsUnitPhoto[];
  solutionPdfName?: string;
  solutionPhotos?: MathsUnitPhoto[];
  figureItOutQuestions: FioQuestion[];
  hidden?: boolean;
}

export interface AdabChapter {
  id: string;
  chapterNumber: number;
  chapterLabel: string;
  title: string;
  summary: string;
  pdfName?: string;
  photos: MathsUnitPhoto[];
  hidden?: boolean;
}

export interface WordMeaning {
  word: string;
  meaning: string;
}

export interface ChapterPhrase {
  phrase: string;
  meaning: string;
}

export interface EnglishChapter {
  id: string;
  chapterLabel: string;
  title: string;
  tag: string;
  summary: string;
  notes: string;
  pdfName?: string;
  photos?: MathsUnitPhoto[];
  wordMeanings: WordMeaning[];
  phrases: ChapterPhrase[];
  hidden?: boolean;
}

export interface CustomSubjectSection {
  id: string;
  label: string;
  title: string;
  summary: string;
  notes: string;
  pdfName?: string;
  photos?: MathsUnitPhoto[];
  hidden?: boolean;
}

export interface CustomSubject {
  id: string;
  name: string;
  sections: CustomSubjectSection[];
}

export interface AdmissionRecord {
  admissionNo: string;
  password: string;
  studentName: string;
  className?: string;
  phone?: string;
  bio?: string;
  profilePhoto?: string;
  profileUpdatedAt?: string;
  passwordUpdatedAt?: string;
  allowMessage?: boolean;
  kusruthiMarks?: number;
}

export interface AdminProfile {
  displayName: string;
  roleTitle?: string;
  phone?: string;
  bio?: string;
  profilePhoto?: string;
  profileUpdatedAt?: string;
  passwordUpdatedAt?: string;
}

export interface KusruthiQuestion {
  id: string;
  question: string;
  expectedAnswer: string;
  assignedToAdmissionNo: string;
  status: 'active' | 'correct' | 'wrong';
  submittedAnswer?: string;
  answeredAt?: string;
  createdAt: string;
}

export interface AdminMessage {
  id: string;
  title: string;
  body: string;
  time: string;
  audience: 'all' | 'own';
  targetAdmissionNo?: string;
}

export interface StudentMessage {
  id: string;
  admissionNo: string;
  studentName: string;
  title: string;
  body: string;
  time: string;
}

export interface AdabPhoto {
  id: string;
  title: string;
  caption: string;
  imageData: string;
  hidden?: boolean;
}

export interface HiddenSubjects {
  outOfSyllabus?: boolean;
  englishCourse?: boolean;
  kusruthiQuestions?: boolean;
  english: boolean;
  maths: boolean;
  adab: boolean;
  custom: Record<string, boolean>;
}

export interface CustomSiteBlock {
  id: string;
  badge: string;
  title: string;
  body: string;
  linkLabel: string;
  linkUrl: string;
  placement: 'login' | 'chooser' | 'both';
}

export interface SiteCustomization {
  portalName: string;
  loginSubtitle: string;
  loginButtonText: string;
  welcomePrefix: string;
  chooserBadgeText: string;
  loginLogoUrl: string;
  loginBgUrl: string;
  siteBgUrl: string;
  overlayOpacity: number;
  cardGlassOpacity: number;
  accentFrom: string;
  accentTo: string;
  cardCornerRadius: 'rounded-xl' | 'rounded-2xl' | 'rounded-3xl';
  fontFamily: 'modern' | 'classic' | 'mono';
  announcementBanner: string;
  showAnnouncementOnLogin: boolean;
  footerNote: string;
  outOfSyllabusTitle: string;
  englishTitle: string;
  englishSubtitle: string;
  mathsTitle: string;
  mathsSubtitle: string;
  adabTitle: string;
  adabSubtitle: string;
  showProfileMenu: boolean;
  customBlocks: CustomSiteBlock[];
  customCss: string;
  updatedAt: string;
}

export interface PortalData {
  maths: MathsUnit[];
  english: EnglishChapter[];
  adabChapters: AdabChapter[];
  customSubjects: CustomSubject[];
  admissionNumbers: AdmissionRecord[];
  messages: AdminMessage[];
  studentMessages: StudentMessage[];
  kusruthiQuestions: KusruthiQuestion[];
  adabPhotos: AdabPhoto[];
  hiddenSubjects: HiddenSubjects;
  adminKey: string;
  adminProfile: AdminProfile;
  siteCustomization: SiteCustomization;
  scienceSeeded?: boolean;
}

export type ActiveScreen =
  | 'lock'
  | 'chooser'
  | 'out-of-syllabus'
  | 'maths'
  | 'english'
  | 'adab'
  | 'custom'
  | 'admin';

export type AdminTab =
  | 'maths'
  | 'english'
  | 'adab'
  | 'subjects'
  | 'admission'
  | 'kusruthi'
  | 'message'
  | 'customize'
  | 'database'
  | 'password';
