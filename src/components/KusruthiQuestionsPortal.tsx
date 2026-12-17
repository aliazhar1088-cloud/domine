import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Brain,
  CheckCircle2,
  Layers,
  LogOut,
  RefreshCw,
  Send,
  SlidersVertical,
  XCircle,
} from 'lucide-react';
import type { KusruthiQuestion } from '../types/portal';

interface KusruthiQuestionsPortalProps {
  authToken: string | null;
  studentName: string;
  admissionNo: string;
  isAdminSession: boolean;
  initialMarks: number;
  onUpdateMarks?: (marks: number) => void;
  onBackToHub: () => void;
  onBackToChooser: () => void;
  onOpenAdminPanel: () => void;
  onLock: () => void;
  onUnauthorized: () => void;
}

export function KusruthiQuestionsPortal({
  authToken,
  studentName,
  admissionNo,
  isAdminSession,
  initialMarks,
  onUpdateMarks,
  onBackToHub,
  onBackToChooser,
  onOpenAdminPanel,
  onLock,
  onUnauthorized,
}: KusruthiQuestionsPortalProps) {
  const [activeQuestion, setActiveQuestion] = useState<KusruthiQuestion | null>(null);
  const [history, setHistory] = useState<KusruthiQuestion[]>([]);
  const [marks, setMarks] = useState<number>(initialMarks);
  const [answerInput, setAnswerInput] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const answerInputRef = useRef<HTMLInputElement | null>(null);
  const resultTimerRef = useRef<number | null>(null);
  const [lastResult, setLastResult] = useState<{
    isCorrect: boolean;
    feedback: string;
    question: KusruthiQuestion;
  } | null>(null);

  useEffect(() => {
    setMarks(initialMarks);
  }, [initialMarks]);

  useEffect(() => {
    if (!activeQuestion) return;
    const focusTimer = window.setTimeout(() => {
      answerInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(focusTimer);
  }, [activeQuestion]);

  useEffect(() => {
    return () => {
      if (resultTimerRef.current !== null) {
        window.clearTimeout(resultTimerRef.current);
      }
    };
  }, []);

  const fetchNextQuestion = useCallback(
    async (options?: { keepLastResult?: boolean; silent?: boolean }) => {
      if (!authToken) {
        onUnauthorized();
        return;
      }
      if (!options?.silent) {
        setIsLoading(true);
      }
      setErrorMsg('');
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch('/api/kusruthi/next', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          signal: controller.signal,
        });
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(json.error || 'Unable to load Kusruthi question right now.');
          return;
        }
        if (!options?.keepLastResult) {
          setLastResult(null);
        }
        setAnswerInput('');
        setActiveQuestion(json.question || null);
        if (Array.isArray(json.history)) {
          setHistory(json.history);
        }
        if (typeof json.marks === 'number') {
          setMarks(json.marks);
          onUpdateMarks?.(json.marks);
        }
      } catch {
        setErrorMsg('Unable to connect to server. Please try again.');
      } finally {
        window.clearTimeout(timer);
        setIsLoading(false);
      }
    },
    [authToken, onUpdateMarks, onUnauthorized]
  );

  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;

    const loadCurrent = async () => {
      setIsLoading(true);
      setErrorMsg('');
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch('/api/kusruthi/current', {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (cancelled) return;
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(json.error || 'Unable to load Kusruthi questions.');
          setIsLoading(false);
          return;
        }
        if (Array.isArray(json.history)) {
          setHistory(json.history);
        }
        if (typeof json.marks === 'number') {
          setMarks(json.marks);
          onUpdateMarks?.(json.marks);
        }
        if (json.question) {
          setActiveQuestion(json.question);
          setIsLoading(false);
        } else {
          await fetchNextQuestion();
        }
      } catch {
        window.clearTimeout(timer);
        if (!cancelled) {
          setErrorMsg('Unable to connect to server. Please try again.');
          setIsLoading(false);
        }
      }
    };

    void loadCurrent();
    return () => {
      cancelled = true;
    };
  }, [authToken, fetchNextQuestion, onUpdateMarks, onUnauthorized]);

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuestion || isSubmitting) return;
    const trimmed = answerInput.trim();
    if (!trimmed) {
      setErrorMsg('ദയവായി നിങ്ങളുടെ ഉത്തരം എഴുതുക (Please write your answer).');
      return;
    }
    if (!authToken) {
      onUnauthorized();
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/kusruthi/answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          questionId: activeQuestion.id,
          answer: trimmed,
        }),
        signal: controller.signal,
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error || 'Unable to check answer right now.');
        return;
      }

      setAnswerInput('');
      setLastResult({
        isCorrect: Boolean(json.isCorrect),
        feedback: String(json.feedback || ''),
        question: json.question as KusruthiQuestion,
      });
      if (resultTimerRef.current !== null) {
        window.clearTimeout(resultTimerRef.current);
      }
      resultTimerRef.current = window.setTimeout(() => {
        setLastResult(null);
      }, 3200);

      if (Array.isArray(json.history)) {
        setHistory(json.history);
      }
      if (typeof json.marks === 'number') {
        setMarks(json.marks);
        onUpdateMarks?.(json.marks);
      }
      if (json.nextQuestion) {
        setActiveQuestion(json.nextQuestion as KusruthiQuestion);
      } else {
        await fetchNextQuestion({ keepLastResult: true, silent: true });
      }
    } catch {
      setErrorMsg('Unable to connect to server. Please try again.');
    } finally {
      window.clearTimeout(timer);
      setIsSubmitting(false);
    }
  };

  return (
    <section className="min-h-screen w-full admin-bg animate-gradient-slow p-3 sm:p-6 pb-24">
      <div className="w-full max-w-5xl mx-auto space-y-6 animate-fade-up">
        {/* Header */}
        <header className="glass-panel rounded-3xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-400/20 border border-amber-300/35 flex items-center justify-center shadow-lg shrink-0">
              <Brain className="w-6 h-6 sm:w-7 sm:h-7 text-amber-200" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-amber-300/20 text-amber-200 border border-amber-300/30">
                  OUT OF SYLLABUS
                </span>
                {!isAdminSession && admissionNo && (
                  <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-bold bg-white/15 text-white border border-white/20">
                    Ad. No: {admissionNo}
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                MIND YOU LOGIC
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isAdminSession && (
              <div className="px-3.5 py-2 rounded-2xl bg-emerald-400/20 border border-emerald-300/35 text-emerald-100 font-extrabold text-xs sm:text-sm flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-300" />
                <span>Marks: {marks}</span>
              </div>
            )}
            <button
              type="button"
              onClick={onBackToHub}
              className="px-3.5 py-2 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-xs sm:text-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Out of Syllabus</span>
            </button>
            <button
              type="button"
              onClick={onBackToChooser}
              className="px-3.5 py-2 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-xs sm:text-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Layers className="w-4 h-4" />
              <span>Subjects</span>
            </button>
            {isAdminSession && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="px-3.5 py-2 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-100 font-semibold text-xs sm:text-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <SlidersVertical className="w-4 h-4" />
                <span>Admin Panel</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLock}
              className="px-3.5 py-2 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-xs sm:text-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Rule Notice */}
        <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-amber-100">
            <Brain className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              ഒരു ചോദ്യം ഒരാൾക്ക് മാത്രം • മലയാളത്തിലുള്ള രസകരമായ ചോദ്യം • ശരിയുത്തരത്തിന് +1 മാർക്ക് (Admin കാണും)
            </span>
          </div>
          <span className="text-xs font-bold text-white/75">
            {studentName}
          </span>
        </div>

        {/* Question Card */}
        <div className="glass-panel rounded-3xl p-5 sm:p-8 shadow-2xl space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-500/25 border border-rose-300/35 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-100 flex items-center gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-200 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {lastResult && (
            <div
              className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                lastResult.isCorrect
                  ? 'bg-emerald-500/20 border-emerald-300/40'
                  : 'bg-rose-500/20 border-rose-300/40'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3">
                {lastResult.isCorrect ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-300 shrink-0 mt-0.5 sm:mt-0" />
                ) : (
                  <XCircle className="w-6 h-6 text-rose-300 shrink-0 mt-0.5 sm:mt-0" />
                )}
                <div className="space-y-0.5">
                  <p className="font-display text-sm sm:text-base font-extrabold text-white">
                    {lastResult.isCorrect ? 'കഴിഞ്ഞത്: ശരിയുത്തരം! (+1 Mark)' : 'കഴിഞ്ഞത്: ഉത്തരം ശരിയല്ല'}
                    <span className="font-normal text-white/80"> · {lastResult.question.question}</span>
                  </p>
                  <p className="text-xs text-white/90">
                    നിങ്ങളുടെ ഉത്തരം: <span className="font-semibold">{lastResult.question.submittedAnswer}</span>
                    {' · '}
                    ശരിയായ ഉത്തരം: <span className="font-extrabold text-amber-200">{lastResult.question.expectedAnswer}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLastResult(null)}
                className="text-xs font-bold text-white/75 hover:text-white underline self-end sm:self-center cursor-pointer shrink-0"
              >
                Hide
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="py-12 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-amber-300 animate-spin mx-auto" />
              <p className="text-sm sm:text-base font-semibold text-white/85">
                MIND YOU LOGIC ചോദ്യം തയ്യാറാക്കുന്നു...
              </p>
            </div>
          ) : activeQuestion ? (
            <form onSubmit={handleSubmitAnswer} className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-amber-300/20 text-amber-200">
                    MIND YOU LOGIC (Only For You)
                  </span>
                  <span className="text-xs text-white/65">{activeQuestion.createdAt}</span>
                </div>
                <div className="rounded-2xl bg-slate-950/55 border border-white/15 p-5 sm:p-6">
                  <p className="font-display text-xl sm:text-2xl font-extrabold text-white leading-relaxed">
                    {activeQuestion.question}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="kusruthiAnswerInput"
                  className="block text-xs font-extrabold uppercase tracking-wider text-amber-200"
                >
                  നിങ്ങളുടെ ഉത്തരം (Write Correct Answer)
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    ref={answerInputRef}
                    id="kusruthiAnswerInput"
                    type="text"
                    autoFocus
                    value={answerInput}
                    onChange={(e) => {
                      setAnswerInput(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="ഉത്തരം എഴുതുക (Malayalam, Manglish, or English)..."
                    className="flex-1 px-4 py-3.5 rounded-2xl bg-slate-950/65 border border-white/25 text-white placeholder-white/50 text-base font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting || !answerInput.trim()}
                    className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-extrabold text-sm sm:text-base shadow-lg hover:brightness-105 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isSubmitting ? 'Checking...' : 'Submit & Next'}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="py-10 text-center space-y-4">
              <p className="text-base text-white/85">
                പുതിയ മലയാളം കുസൃതി ചോദ്യം എടുക്കാൻ താഴെ ക്ലിക്ക് ചെയ്യൂ.
              </p>
              <button
                type="button"
                onClick={() => void fetchNextQuestion()}
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 text-slate-950 font-display font-extrabold text-sm shadow-xl cursor-pointer"
              >
                Get Question
              </button>
            </div>
          )}
        </div>

        {/* Personal History */}
        {history.length > 0 && (
          <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-white">
                നിങ്ങളുടെ പഴയ ചോദ്യങ്ങൾ (Your Kusruthi History)
              </h2>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-white/85">
                {history.length} Answered
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-slate-950/50 border border-white/15 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                        item.status === 'correct'
                          ? 'bg-emerald-400/20 text-emerald-200'
                          : 'bg-rose-400/20 text-rose-200'
                      }`}
                    >
                      {item.status === 'correct' ? '+1 Mark (Correct)' : 'Wrong'}
                    </span>
                    <span className="text-[11px] text-white/55">{item.answeredAt || item.createdAt}</span>
                  </div>
                  <p className="text-sm font-bold text-white">{item.question}</p>
                  <div className="text-xs text-white/80 space-y-0.5">
                    <div>
                      <span className="text-white/55">Your Answer: </span>
                      <span className="font-semibold text-white">{item.submittedAnswer || '-'}</span>
                    </div>
                    <div>
                      <span className="text-amber-200/80">Correct Answer: </span>
                      <span className="font-bold text-amber-200">{item.expectedAnswer}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
