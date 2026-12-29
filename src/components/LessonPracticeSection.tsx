import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { AiPracticeQuestion, Lesson, UserPrivate } from '../types';
import { generateLessonPractice } from '../lib/api';
import { MathFormula } from './MathFormula';
import { RichMathText } from './RichMathText';

interface LessonPracticeSectionProps {
  lesson: Lesson;
  user: UserPrivate | null;
  lockedByAssessment: boolean;
  onRequireAuth: () => void;
}

export function LessonPracticeSection({
  lesson,
  user,
  lockedByAssessment,
  onRequireAuth,
}: LessonPracticeSectionProps) {
  const [questions, setQuestions] = useState<AiPracticeQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reminder, setReminder] = useState("Javobni o'qituvchi bilan tekshiring.");
  const [remainingDaily, setRemainingDaily] = useState<number | null>(null);
  const [dailyLimit, setDailyLimit] = useState<number | null>(null);
  const [pickedByQ, setPickedByQ] = useState<Record<string, number>>({});
  const [hintOpenByQ, setHintOpenByQ] = useState<Record<string, boolean>>({});
  const [solutionOpenByQ, setSolutionOpenByQ] = useState<Record<string, boolean>>({});
  const [activeLessonId, setActiveLessonId] = useState<string>(lesson.id);

  // Clear stale practice questions when switching lessons
  if (activeLessonId !== lesson.id) {
    setActiveLessonId(lesson.id);
    setQuestions([]);
    setPickedByQ({});
    setHintOpenByQ({});
    setSolutionOpenByQ({});
    setError('');
  }

  async function handleGenerate() {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (lockedByAssessment) {
      setError("Test yoki reytingli bellashuv paytida AI mashqlar o'chirilgan.");
      return;
    }
    if (user.blocked) {
      setError('Hisobingiz bloklangan.');
      return;
    }

    setLoading(true);
    setError('');
    setPickedByQ({});
    setHintOpenByQ({});
    setSolutionOpenByQ({});
    try {
      const res = await generateLessonPractice({
        id: lesson.id,
        title: lesson.title,
        topic: lesson.topic,
        grade: lesson.grade,
        latexFormula: lesson.latexFormula,
        summary: lesson.summary,
      });
      setQuestions(res.questions);
      setReminder(res.reminder || "Javobni o'qituvchi bilan tekshiring.");
      setRemainingDaily(res.remainingDaily);
      setDailyLimit(res.dailyLimit);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mashq savollarini yaratib bo'lmadi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Mashq savollari
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Mavzuni mustahkamlash uchun AI yordamida 3 ta sodda mashq savolini yarating.
            {remainingDaily !== null && dailyLimit !== null && (
              <span className="ml-1.5 font-semibold text-slate-700 dark:text-slate-200">
                (Bugun qolgan limit: {remainingDaily}/{dailyLimit})
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          disabled={loading || lockedByAssessment || Boolean(user?.blocked)}
          onClick={handleGenerate}
          className="min-h-[42px] px-4 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700 cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {questions.length > 0 ? 'Yangi mashqlar tuzish' : 'Mashq savollarini yaratish'}
        </button>
      </div>

      {lockedByAssessment && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          Test yoki reytingli bellashuv paytida AI mashq savollari vaqtincha o'chirilgan.
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {questions.length > 0 && (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const picked = pickedByQ[q.id];
            const answered = picked !== undefined;
            const isCorrect = picked === q.correctIndex;
            const showHint = Boolean(hintOpenByQ[q.id]);
            const showSol = Boolean(solutionOpenByQ[q.id]);

            return (
              <div
                key={q.id}
                className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
              >
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {idx + 1}-mashq
                  </p>
                  <RichMathText
                    text={q.prompt}
                    className="text-sm font-semibold text-slate-900 dark:text-white"
                  />
                  {q.latex && (
                    <div className="py-1">
                      <MathFormula formula={q.latex} className="text-base md:text-lg" />
                    </div>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oi) => {
                    const selected = picked === oi;
                    const rightOpt = oi === q.correctIndex;
                    let cls =
                      'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-slate-800 dark:text-slate-200 hover:border-indigo-400';
                    if (answered) {
                      if (rightOpt) {
                        cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200';
                      } else if (selected) {
                        cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200';
                      }
                    }
                    return (
                      <button
                        key={`${q.id}_opt_${oi}`}
                        type="button"
                        onClick={() => setPickedByQ((prev) => ({ ...prev, [q.id]: oi }))}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer ${cls}`}
                      >
                        <RichMathText text={opt} className="leading-snug" />
                      </button>
                    );
                  })}
                </div>

                {answered && (
                  <p
                    className={`text-xs font-bold flex items-center gap-1.5 ${
                      isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Barakalla! To'g'ri javob tanladingiz.
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4" />
                        Yana bir bor urinib ko'ring yoki yo'l-yo'riqni oching.
                      </>
                    )}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setHintOpenByQ((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                    className="min-h-[34px] px-3 rounded-lg bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {showHint ? "Yo'l-yo'riqni yashirish" : "Yo'l-yo'riq"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSolutionOpenByQ((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                    className="min-h-[34px] px-3 rounded-lg bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {showSol ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {showSol ? 'Yechimni yashirish' : 'Yechimni ko‘rsat'}
                  </button>
                </div>

                {showHint && (
                  <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900 p-3 text-xs sm:text-sm text-indigo-900 dark:text-indigo-200">
                    <RichMathText text={q.hint} />
                  </div>
                )}

                {showSol && (
                  <div className="rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700 p-3 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <RichMathText text={q.explanation} />
                    <p className="font-bold text-emerald-700 dark:text-emerald-300 pt-1">
                      Javob: <RichMathText text={q.finalAnswer} className="inline-block" />
                    </p>
                  </div>
                )}
              </div>
            );
          })}

          <p className="text-xs text-center text-slate-500 dark:text-slate-400">
            {reminder}
          </p>
        </div>
      )}
    </div>
  );
}
