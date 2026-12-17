import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  GraduationCap,
  Grid2x2,
  Infinity as InfinityIcon,
  Layers,
  LogOut,
  Mic,
  Play,
  RotateCcw,
  SlidersVertical,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import alphabetBannerImg from '../assets/images/english_alphabet_banner_1796645878890.jpg';
import vocabWorldImg from '../assets/images/english_vocabulary_world_1796645877739.jpg';
import actionsSceneImg from '../assets/images/english_actions_scene_1796645879643.jpg';
import grammarSceneImg from '../assets/images/english_grammar_scene_1796645879229.jpg';
import britishAccentImg from '../assets/images/english_british_accent_scene_1796657153144.jpg';
import speakingStudioImg from '../assets/images/english_speaking_studio_scene_1796657153644.jpg';
import {
  QUICK_ALPHABET_CARDS,
  TIER_MILESTONES,
  buildLessonForLevel,
  type GeneratedLesson,
} from '../data/englishCourseData';
import { PictureIllustration } from './PictureVisuals';

interface EnglishWithPicturesPortalProps {
  authToken?: string | null;
  studentName: string;
  isAdminSession: boolean;
  onBackToHub: () => void;
  onBackToChooser: () => void;
  onOpenAdminPanel: () => void;
  onLock: () => void;
}

interface SpeechCheckResult {
  transcript: string;
  accuracy: number;
  missedWords: string[];
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SavedEnglishProgress {
  currentLevel: number;
  highestLevelCompleted: number;
  xp: number;
  streak: number;
}

const BANNER_IMAGES: Record<GeneratedLesson['bannerImageKey'], string> = {
  alphabet: alphabetBannerImg,
  vocab: vocabWorldImg,
  actions: actionsSceneImg,
  grammar: grammarSceneImg,
  accent: britishAccentImg,
  studio: speakingStudioImg,
};

function normalizeWords(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function evaluateSpeechMatch(targetText: string, transcript: string): SpeechCheckResult {
  const target = normalizeWords(targetText);
  const spokenSet = new Set(normalizeWords(transcript));
  let matched = 0;
  const missedWords: string[] = [];

  for (const word of target) {
    if (spokenSet.has(word)) {
      matched += 1;
    } else {
      missedWords.push(word);
    }
  }

  const accuracy = target.length > 0 ? Math.round((matched / target.length) * 100) : 0;
  return {
    transcript: transcript.trim(),
    accuracy,
    missedWords,
  };
}

function loadSavedProgress(storageKey: string): SavedEnglishProgress {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return { currentLevel: 1, highestLevelCompleted: 0, xp: 0, streak: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<SavedEnglishProgress>;
    return {
      currentLevel:
        typeof parsed.currentLevel === 'number' && parsed.currentLevel >= 1
          ? Math.floor(parsed.currentLevel)
          : 1,
      highestLevelCompleted:
        typeof parsed.highestLevelCompleted === 'number' && parsed.highestLevelCompleted >= 0
          ? Math.floor(parsed.highestLevelCompleted)
          : 0,
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : 0,
      streak:
        typeof parsed.streak === 'number' && parsed.streak >= 0 ? Math.floor(parsed.streak) : 0,
    };
  } catch {
    return { currentLevel: 1, highestLevelCompleted: 0, xp: 0, streak: 0 };
  }
}

export function EnglishWithPicturesPortal({
  authToken,
  studentName,
  isAdminSession,
  onBackToHub,
  onBackToChooser,
  onOpenAdminPanel,
  onLock,
}: EnglishWithPicturesPortalProps) {
  const storageKey = `study_portal_english_endless_${(studentName || 'student')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')}`;

  const initialProgress = useMemo(() => loadSavedProgress(storageKey), [storageKey]);
  const hasLoadedDbProgressRef = useRef(false);

  const [viewMode, setViewMode] = useState<'lesson' | 'az-board'>('lesson');
  const [currentLevel, setCurrentLevel] = useState<number>(initialProgress.currentLevel);
  const [highestLevelCompleted, setHighestLevelCompleted] = useState<number>(
    initialProgress.highestLevelCompleted
  );
  const [xp, setXp] = useState<number>(initialProgress.xp);
  const [streak, setStreak] = useState<number>(initialProgress.streak);

  // Strict Teach-First -> Practice-Only-What-Was-Taught cycle
  const [phase, setPhase] = useState<'teach' | 'practice' | 'complete'>('teach');
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [levelCorrectCount, setLevelCorrectCount] = useState(0);
  const [slowSpeech, setSlowSpeech] = useState(false);
  const [britishVoice, setBritishVoice] = useState<SpeechSynthesisVoice | null>(null);

  // Per-exercise answer state
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [selectedTileIndices, setSelectedTileIndices] = useState<number[]>([]);
  const [checkedStatus, setCheckedStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Speech Recognition state
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [speechResult, setSpeechResult] = useState<SpeechCheckResult | null>(null);
  const [micNotice, setMicNotice] = useState('');

  const lesson = useMemo(() => buildLessonForLevel(currentLevel), [currentLevel]);
  const currentExercise = lesson.exercises[exerciseIndex];

  // Load progress from server database on mount
  useEffect(() => {
    if (!authToken) {
      hasLoadedDbProgressRef.current = true;
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/english-course/progress', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => null)) as {
          progress?: Partial<SavedEnglishProgress>;
        } | null;
        if (cancelled || !data?.progress) return;
        const dbP = data.progress;
        setCurrentLevel((prev) =>
          Math.max(prev, typeof dbP.currentLevel === 'number' ? dbP.currentLevel : 1)
        );
        setHighestLevelCompleted((prev) =>
          Math.max(
            prev,
            typeof dbP.highestLevelCompleted === 'number' ? dbP.highestLevelCompleted : 0
          )
        );
        setXp((prev) => Math.max(prev, typeof dbP.xp === 'number' ? dbP.xp : 0));
        setStreak((prev) => Math.max(prev, typeof dbP.streak === 'number' ? dbP.streak : 0));
      } catch {
        // Ignore transient network errors
      } finally {
        if (!cancelled) {
          hasLoadedDbProgressRef.current = true;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  useEffect(() => {
    const nextProgress: SavedEnglishProgress = {
      currentLevel,
      highestLevelCompleted,
      xp,
      streak,
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextProgress));
    } catch {
      // Ignore storage quota errors
    }

    if (!authToken || !hasLoadedDbProgressRef.current) return;
    const timer = window.setTimeout(() => {
      void fetch('/api/english-course/progress', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ progress: nextProgress }),
      }).catch(() => {});
    }, 350);

    return () => window.clearTimeout(timer);
  }, [authToken, storageKey, currentLevel, highestLevelCompleted, xp, streak]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const pickBritishVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return;
      const gbExact = voices.find((v) => v.lang.toLowerCase() === 'en-gb');
      const gbPrefix = voices.find((v) => v.lang.toLowerCase().startsWith('en-gb'));
      const ukNamed = voices.find((v) =>
        /british|uk|daniel|libby|sonia|ryan|george|hazel|martha/i.test(v.name)
      );
      const anyEnglish = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      setBritishVoice(gbExact || gbPrefix || ukNamed || anyEnglish || null);
    };

    pickBritishVoice();
    window.speechSynthesis.onvoiceschanged = pickBritishVoice;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cleanup errors
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const speakEnglish = (text: string, overrideSlow?: boolean) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = britishVoice?.lang || 'en-GB';
      if (britishVoice) {
        utter.voice = britishVoice;
      }
      const useSlow = overrideSlow ?? slowSpeech;
      utter.rate = useSlow ? 0.72 : 0.96;
      utter.pitch = 1;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors
    }
  };

  const resetExerciseState = () => {
    setSelectedChoice(null);
    setSelectedTileIndices([]);
    setCheckedStatus('idle');
    setSpeechResult(null);
    setMicNotice('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsRecording(false);
  };

  const openLevel = (lvl: number) => {
    setViewMode('lesson');
    setCurrentLevel(Math.max(1, lvl));
    setPhase('teach');
    setExerciseIndex(0);
    setLevelCorrectCount(0);
    resetExerciseState();
  };

  const handleStartPractice = () => {
    setPhase('practice');
    setExerciseIndex(0);
    setLevelCorrectCount(0);
    resetExerciseState();
  };

  const handleToggleTile = (tileIdx: number) => {
    if (checkedStatus !== 'idle') return;
    setSelectedTileIndices((prev) =>
      prev.includes(tileIdx) ? prev.filter((i) => i !== tileIdx) : [...prev, tileIdx]
    );
  };

  const builtSentence =
    currentExercise?.type === 'tile-build' && currentExercise.tileWords
      ? selectedTileIndices.map((idx) => currentExercise.tileWords![idx]).join(' ')
      : '';

  const canCheckAnswer = (() => {
    if (!currentExercise || checkedStatus !== 'idle') return false;
    if (currentExercise.type === 'picture-pick' || currentExercise.type === 'picture-choice') {
      return selectedChoice !== null;
    }
    if (currentExercise.type === 'tile-build') {
      return selectedTileIndices.length > 0;
    }
    if (currentExercise.type === 'speak-repeat') {
      return speechResult !== null;
    }
    return false;
  })();

  const handleCheckAnswer = () => {
    if (!currentExercise || checkedStatus !== 'idle') return;

    let isRight = false;
    if (currentExercise.type === 'picture-pick' || currentExercise.type === 'picture-choice') {
      isRight = selectedChoice === currentExercise.correctAnswer;
    } else if (currentExercise.type === 'tile-build') {
      isRight =
        builtSentence.trim().toLowerCase() === currentExercise.correctAnswer.trim().toLowerCase();
    } else if (currentExercise.type === 'speak-repeat') {
      isRight = (speechResult?.accuracy ?? 0) >= 60;
    }

    setCheckedStatus(isRight ? 'correct' : 'wrong');
    if (isRight) {
      setXp((x) => x + 15);
      setStreak((s) => s + 1);
      setLevelCorrectCount((c) => c + 1);
    } else {
      setStreak(0);
    }
    speakEnglish(currentExercise.speakText);
  };

  const handleSpokeAloudFallback = () => {
    if (!currentExercise || checkedStatus !== 'idle') return;
    setCheckedStatus('correct');
    setXp((x) => x + 10);
    setStreak((s) => s + 1);
    setLevelCorrectCount((c) => c + 1);
    speakEnglish(currentExercise.speakText);
  };

  const handleContinue = () => {
    const nextIdx = exerciseIndex + 1;
    if (nextIdx >= lesson.exercises.length) {
      setHighestLevelCompleted((prev) => Math.max(prev, currentLevel));
      setPhase('complete');
      resetExerciseState();
    } else {
      setExerciseIndex(nextIdx);
      resetExerciseState();
    }
  };

  const handleStartMic = () => {
    if (!currentExercise) return;
    setMicNotice('');

    if (isRecording && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsRecording(false);
      return;
    }

    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstanceLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike })
        .webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setMicNotice(
        'Microphone check needs Chrome or Edge. Tap "Listen UK", repeat aloud, then tap "I Spoke Aloud".'
      );
      speakEnglish(currentExercise.speakText);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const rec = new SpeechRecCtor();
      rec.lang = 'en-GB';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        const evalRes = evaluateSpeechMatch(currentExercise.correctAnswer, transcript);
        setSpeechResult(evalRes);
        setIsRecording(false);
        recognitionRef.current = null;
      };

      rec.onerror = (ev) => {
        if (ev?.error === 'not-allowed') {
          setMicNotice('Microphone blocked. Allow mic permission or tap "I Spoke Aloud".');
        } else {
          setMicNotice('Could not hear clearly. Try again or tap "I Spoke Aloud".');
        }
        setIsRecording(false);
        recognitionRef.current = null;
      };

      rec.onend = () => {
        setIsRecording(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      setIsRecording(true);
      rec.start();
    } catch {
      setMicNotice('Microphone unavailable here. Tap "Listen UK", say it aloud, then tap "I Spoke Aloud".');
      setIsRecording(false);
    }
  };

  const itemsMasteredCount = highestLevelCompleted * 3;

  return (
    <section className="fixed inset-0 z-40 w-full min-h-screen overflow-y-auto english-bg p-3 sm:p-5 pb-20 flex flex-col">
      <div className="w-full flex-1 flex flex-col gap-4 animate-fade-up">
        {/* Header */}
        <header className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-sky-400/20 border border-sky-300/35 flex items-center justify-center shadow-lg shrink-0">
              <BookOpen className="w-6 h-6 sm:w-7 sm:h-7 text-sky-200" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-200">
                OUT OF SYLLABUS · {studentName || 'Student'} · {britishVoice ? britishVoice.name : 'British UK Voice'}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                Endless English With Pictures
              </h1>
              <p className="text-xs text-white/80">
                ആദ്യം ചിത്രങ്ങളിലൂടെ പഠിക്കും — പഠിച്ചതിൽ നിന്ന് മാത്രം ചോദ്യങ്ങൾ! തീരാത്ത പാഠങ്ങൾ ∞
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSlowSpeech((s) => !s)}
              className={`px-3 py-2 rounded-xl border font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                slowSpeech
                  ? 'bg-emerald-400/25 border-emerald-300/45 text-emerald-100'
                  : 'bg-white/15 border-white/25 text-white hover:bg-white/25'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{slowSpeech ? 'UK Voice: Slow' : 'UK Voice: Normal'}</span>
            </button>
            <button
              type="button"
              onClick={onBackToHub}
              className="px-3 py-2 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Out of Syllabus</span>
            </button>
            <button
              type="button"
              onClick={onBackToChooser}
              className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Subjects</span>
            </button>
            {isAdminSession && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-100 font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <SlidersVertical className="w-3.5 h-3.5" />
                <span>Admin Panel</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLock}
              className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Stats & Mode Bar */}
        <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm font-bold text-white px-1">
            <span className="flex items-center gap-1.5 text-amber-200 tabular-nums">
              <Award className="w-4 h-4" />
              <span>{xp} XP</span>
            </span>
            <span className="text-white/30">·</span>
            <span className="flex items-center gap-1.5 text-orange-300 tabular-nums">
              <Flame className="w-4 h-4" />
              <span>{streak} Streak</span>
            </span>
            <span className="text-white/30">·</span>
            <span className="text-emerald-200 tabular-nums">
              Level {currentLevel} · Mastered: {itemsMasteredCount} Lessons
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-950/45 p-1 rounded-xl border border-white/15">
            <button
              type="button"
              onClick={() => setViewMode('lesson')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
                viewMode === 'lesson'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Endless Lessons</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('az-board')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
                viewMode === 'az-board'
                  ? 'bg-amber-300 text-slate-950'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              <span>A–Z Picture Board</span>
            </button>
          </div>
        </div>

        {/* MODE 1: A-Z TAP & HEAR PICTURE BOARD */}
        {viewMode === 'az-board' && (
          <div className="space-y-4">
            <div className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-white">
                  Tap Any Picture to Hear It (ചിത്രത്തിൽ തൊട്ട് കേൾക്കൂ)
                </h2>
                <p className="text-xs sm:text-sm text-white/75">
                  A മുതൽ Z വരെയുള്ള ചിത്രങ്ങളിൽ തൊടുമ്പോൾ ബ്രിട്ടീഷ് ശബ്ദത്തിൽ വാക്ക് കേൾക്കാം.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('lesson')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Back to Level {currentLevel} →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
              {QUICK_ALPHABET_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => speakEnglish(card.speakText)}
                  className="glass-card rounded-2xl p-3 flex flex-col items-center gap-2 text-center hover:bg-white/20 active:scale-95 transition-all cursor-pointer"
                >
                  <div className="w-full h-20 rounded-xl bg-slate-950/55 border border-white/10 p-2 flex items-center justify-center">
                    <PictureIllustration picture={card.picture} className="w-full h-full" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-extrabold text-white">{card.title}</p>
                    <p className="text-xs font-semibold text-amber-200">{card.malayalam}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MODE 2: ENDLESS TEACH-FIRST DUOLINGO PATH */}
        {viewMode === 'lesson' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start flex-1">
            {/* Left Multi-Year Stage Sidebar */}
            <aside className="lg:col-span-4 space-y-2.5">
              <div className="px-1 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-extrabold text-white/95 flex items-center gap-1.5">
                    <InfinityIcon className="w-4 h-4 text-emerald-300" />
                    <span>Endless Journey (Level 1 → ∞)</span>
                  </h2>
                  <p className="text-xs text-white/65">
                    എത്ര വർഷം പഠിച്ചാലും തീരാത്ത പാഠങ്ങൾ
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                {TIER_MILESTONES.map((ms) => {
                  const isActiveTier = lesson.tier === ms.tier;
                  const isUnlocked = highestLevelCompleted + 1 >= ms.startLevel;
                  return (
                    <button
                      key={ms.tier}
                      type="button"
                      onClick={() => openLevel(ms.startLevel)}
                      className={`w-full text-left rounded-2xl p-3 border transition-all cursor-pointer flex items-center gap-3 ${
                        isActiveTier
                          ? 'bg-gradient-to-r from-emerald-400/25 to-sky-400/20 border-emerald-300/60 shadow-lg'
                          : 'bg-white/10 hover:bg-white/15 border-white/15'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-xl bg-slate-950/60 border border-white/15 p-1.5 shrink-0 flex items-center justify-center">
                        <PictureIllustration picture={ms.picture} className="w-full h-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-xs sm:text-sm font-extrabold text-white truncate">
                            {ms.title}
                          </span>
                          <span className="text-[11px] font-bold text-amber-200 tabular-nums shrink-0">
                            Lv {ms.startLevel}+
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-white/75 truncate">
                          {ms.malayalamTitle}
                        </p>
                        {!isUnlocked && (
                          <p className="text-[10px] text-cyan-200/80">Tap to jump ahead</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick Level Stepper */}
              <div className="glass-card rounded-2xl p-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={currentLevel <= 1}
                  onClick={() => openLevel(currentLevel - 1)}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                >
                  ← Prev Level
                </button>
                <span className="text-xs font-extrabold text-amber-200 tabular-nums">
                  Current: Level {currentLevel}
                </span>
                <button
                  type="button"
                  onClick={() => openLevel(currentLevel + 1)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-400/25 hover:bg-emerald-400/35 text-xs font-bold text-emerald-100 cursor-pointer"
                >
                  Next Level →
                </button>
              </div>
            </aside>

            {/* Main Lesson Canvas */}
            <div className="lg:col-span-8 glass-panel rounded-3xl p-4 sm:p-6 space-y-5 shadow-2xl">
              {/* Top Banner + Phase Progress */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-12 rounded-xl overflow-hidden bg-slate-900/60 shrink-0 border border-white/15">
                    <img
                      src={BANNER_IMAGES[lesson.bannerImageKey]}
                      alt={lesson.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-emerald-200 truncate">
                      {lesson.malayalamTitle}
                    </p>
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-white truncate">
                      {lesson.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {phase === 'practice' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhase('teach');
                          resetExerciseState();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-amber-200 flex items-center gap-1 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>See Taught Cards</span>
                      </button>
                    )}
                    <span className="text-xs font-extrabold text-amber-200 tabular-nums">
                      {phase === 'teach'
                        ? 'Step 1 · Learn'
                        : phase === 'complete'
                          ? 'Done'
                          : `Q ${exerciseIndex + 1} / ${lesson.exercises.length}`}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                {phase === 'practice' && (
                  <div className="grid grid-cols-5 gap-1.5">
                    {lesson.exercises.map((ex, idx) => {
                      const filled = idx < exerciseIndex;
                      const current = idx === exerciseIndex;
                      return (
                        <div
                          key={ex.id}
                          className={`h-2.5 rounded-full transition-all ${
                            filled ? 'bg-emerald-400' : current ? 'bg-amber-300' : 'bg-white/15'
                          }`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* PHASE 1: TEACH FIRST WITH PICTURES */}
              {phase === 'teach' && (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-slate-950/50 border border-white/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
                        Step 1: ഇവ ആദ്യം ചിത്രങ്ങളിലൂടെ പഠിക്കൂ (Learn These First)
                      </h3>
                      <p className="text-xs sm:text-sm text-amber-200">
                        താഴെ പഠിപ്പിക്കുന്ന ഈ {lesson.teachItems.length} കാർഡുകളിൽ നിന്ന് മാത്രമേ അടുത്ത ഘട്ടത്തിൽ ചോദ്യങ്ങൾ വരികയുള്ളൂ!
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {lesson.teachItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="glass-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4 border border-white/20"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white/70">
                          <span>Card {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => speakEnglish(`${item.english}. ${item.sentence}`)}
                            className="px-2.5 py-1 rounded-lg bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/35 text-sky-100 flex items-center gap-1 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Listen UK</span>
                          </button>
                        </div>

                        <div className="rounded-2xl bg-slate-950/55 border border-white/15 p-3 h-32 flex items-center justify-center">
                          <PictureIllustration
                            picture={item.picture}
                            colorHex={item.colorHex}
                            numberLabel={item.numberLabel}
                            className="h-24 w-32"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <h4 className="font-display text-xl font-extrabold text-white">
                            {item.english}
                          </h4>
                          <p className="text-base font-bold text-amber-200">{item.malayalam}</p>
                          <p className="text-xs text-emerald-200 font-semibold">
                            {item.pronunciationTip}
                          </p>
                          <div className="pt-2 border-t border-white/15 space-y-1">
                            <p className="text-sm font-semibold text-white">{item.sentence}</p>
                            <p className="text-xs text-white/75">{item.sentenceMalayalam}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleStartPractice}
                      className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 font-display font-extrabold text-sm sm:text-base shadow-xl hover:brightness-105 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>പഠിച്ചതിൽ നിന്ന് ചോദ്യങ്ങൾ തുടങ്ങാം (Start Questions)</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* PHASE 2: PRACTICE STRICTLY WHAT WAS TAUGHT */}
              {phase === 'practice' && currentExercise && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                        {currentExercise.prompt}
                      </h3>
                      <p className="text-sm font-semibold text-amber-200">
                        {currentExercise.promptMalayalam}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakEnglish(currentExercise.speakText, false)}
                        className="px-3.5 py-2 rounded-xl bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/35 text-sky-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>Listen UK</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakEnglish(currentExercise.speakText, true)}
                        className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Slow
                      </button>
                    </div>
                  </div>

                  {/* TYPE 1: PICTURE-PICK */}
                  {currentExercise.type === 'picture-pick' && currentExercise.pictureOptions && (
                    <div className="grid grid-cols-2 gap-3.5">
                      {currentExercise.pictureOptions.map((opt) => {
                        const chosen = selectedChoice === opt.label;
                        const isRightOpt = opt.label === currentExercise.correctAnswer;
                        let style = 'bg-slate-950/55 border-white/15 hover:bg-white/15';
                        if (checkedStatus === 'idle' && chosen) {
                          style = 'bg-sky-500/25 border-sky-300 ring-2 ring-sky-300/60';
                        } else if (checkedStatus !== 'idle' && isRightOpt) {
                          style = 'bg-emerald-500/25 border-emerald-300';
                        } else if (checkedStatus === 'wrong' && chosen) {
                          style = 'bg-rose-500/25 border-rose-300';
                        }

                        return (
                          <button
                            key={opt.label}
                            type="button"
                            disabled={checkedStatus !== 'idle'}
                            onClick={() => {
                              setSelectedChoice(opt.label);
                              speakEnglish(opt.label);
                            }}
                            className={`rounded-3xl border p-4 flex flex-col items-center gap-3 transition-all cursor-pointer ${style}`}
                          >
                            <div className="w-full h-24 sm:h-28 flex items-center justify-center">
                              <PictureIllustration
                                picture={opt.picture}
                                colorHex={opt.colorHex}
                                numberLabel={opt.numberLabel}
                                className="h-24 w-28"
                              />
                            </div>
                            <div className="text-center">
                              <p className="font-display text-base sm:text-lg font-extrabold text-white">
                                {opt.label}
                              </p>
                              <p className="text-xs text-amber-200 font-semibold">
                                {opt.malayalam}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* TYPE 2: PICTURE-CHOICE */}
                  {currentExercise.type === 'picture-choice' && currentExercise.textOptions && (
                    <div className="space-y-4">
                      {currentExercise.picture && (
                        <div className="rounded-3xl bg-slate-950/55 border border-white/15 p-5 flex items-center justify-center h-36">
                          <PictureIllustration
                            picture={currentExercise.picture}
                            colorHex={currentExercise.colorHex}
                            numberLabel={currentExercise.numberLabel}
                            className="h-28 w-40"
                          />
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {currentExercise.textOptions.map((opt) => {
                          const chosen = selectedChoice === opt;
                          const isRightOpt = opt === currentExercise.correctAnswer;
                          let style = 'bg-white/10 hover:bg-white/20 border-white/20 text-white';
                          if (checkedStatus === 'idle' && chosen) {
                            style = 'bg-sky-500/30 border-sky-300 text-white ring-2 ring-sky-300/60';
                          } else if (checkedStatus !== 'idle' && isRightOpt) {
                            style = 'bg-emerald-500/30 border-emerald-300 text-emerald-100';
                          } else if (checkedStatus === 'wrong' && chosen) {
                            style = 'bg-rose-500/30 border-rose-300 text-rose-100';
                          }

                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={checkedStatus !== 'idle'}
                              onClick={() => setSelectedChoice(opt)}
                              className={`rounded-2xl border p-4 text-left font-bold text-sm sm:text-base transition-all cursor-pointer flex items-center justify-between gap-2 ${style}`}
                            >
                              <span>{opt}</span>
                              {checkedStatus !== 'idle' && isRightOpt && (
                                <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                              )}
                              {checkedStatus === 'wrong' && chosen && !isRightOpt && (
                                <XCircle className="w-5 h-5 text-rose-300 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* TYPE 3: TILE-BUILD */}
                  {currentExercise.type === 'tile-build' && currentExercise.tileWords && (
                    <div className="space-y-4">
                      {currentExercise.picture && (
                        <div className="rounded-3xl bg-slate-950/55 border border-white/15 p-4 flex items-center justify-center h-32">
                          <PictureIllustration
                            picture={currentExercise.picture}
                            colorHex={currentExercise.colorHex}
                            numberLabel={currentExercise.numberLabel}
                            className="h-24 w-36"
                          />
                        </div>
                      )}

                      <div className="min-h-[64px] rounded-2xl bg-slate-950/60 border border-white/20 p-3 flex flex-wrap items-center gap-2">
                        {selectedTileIndices.length === 0 ? (
                          <span className="text-xs sm:text-sm text-white/50">
                            Tap word tiles below in correct order...
                          </span>
                        ) : (
                          selectedTileIndices.map((tileIdx) => (
                            <button
                              key={tileIdx}
                              type="button"
                              disabled={checkedStatus !== 'idle'}
                              onClick={() => handleToggleTile(tileIdx)}
                              className="px-3.5 py-2 rounded-xl bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer shadow-sm"
                            >
                              {currentExercise.tileWords![tileIdx]}
                            </button>
                          ))
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 justify-center pt-1">
                        {currentExercise.tileWords.map((word, idx) => {
                          const used = selectedTileIndices.includes(idx);
                          return (
                            <button
                              key={`${word}-${idx}`}
                              type="button"
                              disabled={used || checkedStatus !== 'idle'}
                              onClick={() => handleToggleTile(idx)}
                              className={`px-4 py-2.5 rounded-xl border font-bold text-sm transition-all ${
                                used
                                  ? 'bg-white/5 border-white/10 text-transparent select-none cursor-default'
                                  : 'bg-white/15 hover:bg-white/25 border-white/25 text-white cursor-pointer active:scale-95'
                              }`}
                            >
                              {word}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* TYPE 4: SPEAK-REPEAT */}
                  {currentExercise.type === 'speak-repeat' && (
                    <div className="space-y-4">
                      <div className="rounded-3xl bg-slate-950/55 border border-white/15 p-5 flex flex-col sm:flex-row items-center gap-5">
                        {currentExercise.picture && (
                          <div className="w-32 h-24 rounded-2xl bg-white/10 p-2 shrink-0 flex items-center justify-center">
                            <PictureIllustration
                              picture={currentExercise.picture}
                              colorHex={currentExercise.colorHex}
                              numberLabel={currentExercise.numberLabel}
                              className="w-full h-full"
                            />
                          </div>
                        )}
                        <div className="space-y-1.5 text-center sm:text-left">
                          <p className="font-display text-lg sm:text-xl font-extrabold text-white">
                            &ldquo;{currentExercise.speakText}&rdquo;
                          </p>
                          <p className="text-sm font-semibold text-amber-200">
                            {currentExercise.malayalamMeaning}
                          </p>
                          <p className="text-xs text-emerald-200">
                            UK Tip: {currentExercise.pronunciationTip}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          disabled={checkedStatus !== 'idle'}
                          onClick={handleStartMic}
                          className={`px-5 py-3 rounded-2xl font-display font-extrabold text-sm flex items-center gap-2 cursor-pointer transition-all ${
                            isRecording
                              ? 'bg-rose-500 text-white'
                              : 'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 shadow-lg'
                          }`}
                        >
                          {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                          <span>{isRecording ? 'Listening... Tap Stop' : 'Speak Into Mic'}</span>
                        </button>

                        {checkedStatus === 'idle' && (
                          <button
                            type="button"
                            onClick={handleSpokeAloudFallback}
                            className="px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-bold text-xs sm:text-sm cursor-pointer"
                          >
                            I Spoke Aloud →
                          </button>
                        )}
                      </div>

                      {micNotice && (
                        <p className="text-xs text-center text-amber-200">{micNotice}</p>
                      )}

                      {speechResult && (
                        <div className="rounded-2xl bg-slate-950/60 border border-white/15 p-3.5 text-xs sm:text-sm space-y-1">
                          <div className="flex items-center justify-between gap-2 font-bold text-white">
                            <span>Heard: &ldquo;{speechResult.transcript}&rdquo;</span>
                            <span className="text-emerald-300 tabular-nums">
                              {speechResult.accuracy}% Match
                            </span>
                          </div>
                          {speechResult.missedWords.length > 0 && (
                            <p className="text-amber-200">
                              Repeat clearly: {speechResult.missedWords.join(', ')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Check / Feedback Footer Bar */}
                  <div
                    className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                      checkedStatus === 'correct'
                        ? 'bg-emerald-500/20 border-emerald-300/50'
                        : checkedStatus === 'wrong'
                          ? 'bg-rose-500/20 border-rose-300/50'
                          : 'bg-slate-950/45 border-white/15'
                    }`}
                  >
                    {checkedStatus === 'idle' ? (
                      <>
                        <p className="text-xs sm:text-sm text-white/75">
                          {currentExercise.type === 'speak-repeat'
                            ? 'Tap Speak Into Mic, then click Check Answer.'
                            : 'Select your answer above, then tap Check Answer.'}
                        </p>
                        <button
                          type="button"
                          disabled={!canCheckAnswer}
                          onClick={handleCheckAnswer}
                          className={`px-6 py-2.5 rounded-xl font-display font-extrabold text-sm transition-all whitespace-nowrap shrink-0 ${
                            canCheckAnswer
                              ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 text-slate-950 cursor-pointer shadow-lg'
                              : 'bg-white/10 text-white/40 cursor-not-allowed'
                          }`}
                        >
                          Check Answer
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="space-y-1">
                          <p
                            className={`font-display text-base font-extrabold flex items-center gap-1.5 ${
                              checkedStatus === 'correct' ? 'text-emerald-200' : 'text-rose-200'
                            }`}
                          >
                            {checkedStatus === 'correct' ? (
                              <>
                                <CheckCircle2 className="w-5 h-5" />
                                <span>Spot on! Brilliant!</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-5 h-5" />
                                <span>Answer: {currentExercise.correctAnswer}</span>
                              </>
                            )}
                          </p>
                          <p className="text-xs sm:text-sm text-white/90">
                            {currentExercise.malayalamMeaning} ·{' '}
                            <span className="text-amber-200">
                              {currentExercise.pronunciationTip}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleContinue}
                          className="px-6 py-2.5 rounded-xl bg-white text-slate-950 font-display font-extrabold text-sm cursor-pointer whitespace-nowrap shrink-0 shadow-lg hover:bg-amber-100"
                        >
                          Continue →
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* PHASE 3: LEVEL COMPLETE -> IMMEDIATELY TO LEVEL N+1 */}
              {phase === 'complete' && (
                <div className="rounded-3xl bg-slate-950/55 border border-white/15 p-6 sm:p-8 text-center space-y-5">
                  <div className="w-24 h-20 mx-auto rounded-2xl bg-white/10 p-2 flex items-center justify-center">
                    <PictureIllustration
                      picture={lesson.teachItems[0].picture}
                      colorHex={lesson.teachItems[0].colorHex}
                      numberLabel={lesson.teachItems[0].numberLabel}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                      Level {currentLevel} Complete!
                    </h3>
                    <p className="text-base font-bold text-emerald-300 tabular-nums">
                      Score: {levelCorrectCount} / {lesson.exercises.length} · Earned +
                      {levelCorrectCount * 15} XP
                    </p>
                    <p className="text-sm text-white/80 max-w-md mx-auto">
                      അഭിനന്ദനങ്ങൾ! Level {currentLevel + 1}-ലേക്ക് പോയി അടുത്ത പുതിയ വാക്കുകളും വാക്യങ്ങളും ചിത്രങ്ങളിലൂടെ പഠിക്കാം — പഠനം ഒരിക്കലും അവസാനിക്കുന്നില്ല!
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => openLevel(currentLevel)}
                      className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Replay Level {currentLevel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openLevel(currentLevel + 1)}
                      className="px-7 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 font-display font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer shadow-lg"
                    >
                      <span>Start Level {currentLevel + 1} (Learn New Words)</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
