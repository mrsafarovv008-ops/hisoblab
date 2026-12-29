import { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, RotateCcw, XCircle } from 'lucide-react';
import type { SampleGradeTest } from '../data/sampleGradesData';
import { MathFormula } from './MathFormula';

interface SampleTestPanelProps {
  tests: SampleGradeTest[];
  defaultGrade?: number;
  initialGradeOnly?: number;
  onAssessmentActiveChange?: (active: boolean) => void;
}

export function SampleTestPanel({
  tests,
  defaultGrade = 8,
  initialGradeOnly,
  onAssessmentActiveChange,
}: SampleTestPanelProps) {
  const initialGrade =
    initialGradeOnly && tests.some((t) => t.grade === initialGradeOnly)
      ? initialGradeOnly
      : tests.some((t) => t.grade === defaultGrade)
        ? defaultGrade
        : tests[0]?.grade || 1;

  const [selectedGrade, setSelectedGrade] = useState<number>(initialGrade);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    if (initialGradeOnly && tests.some((t) => t.grade === initialGradeOnly)) {
      setSelectedGrade(initialGradeOnly);
      setAnswers({});
    }
  }, [initialGradeOnly, tests]);

  const activeTest =
    (initialGradeOnly
      ? tests.find((t) => t.grade === initialGradeOnly)
      : tests.find((t) => t.grade === selectedGrade)) || tests[0];

  const totalCount = activeTest ? activeTest.questions.length : 0;
  const answeredCount = activeTest
    ? activeTest.questions.filter((q) => answers[q.id] !== undefined).length
    : 0;
  const correctCount = activeTest
    ? activeTest.questions.filter((q) => answers[q.id] === q.correctIndex).length
    : 0;
  const allAnswered = totalCount > 0 && answeredCount === totalCount;

  useEffect(() => {
    if (!onAssessmentActiveChange) return;
    const active = answeredCount > 0 && !allAnswered;
    onAssessmentActiveChange(active);
    return () => onAssessmentActiveChange(false);
  }, [answeredCount, allAnswered, onAssessmentActiveChange]);

  if (!activeTest) return null;

  function handleSelectGrade(grade: number) {
    setSelectedGrade(grade);
    setAnswers({});
  }

  function handlePickOption(questionId: string, optionIndex: number) {
    if (answers[questionId] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  }

  function handleReset() {
    setAnswers({});
  }

  return (
    <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs font-bold">
              Namuna
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {activeTest.grade}-sinf · {activeTest.topic} · {totalCount} savol
            </span>
          </div>
          <h2 className="font-display text-lg md:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#2563EB] shrink-0" />
            {activeTest.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Guruhga qo'shilmasdan ham sinab ko'rishingiz mumkin. Har bir javobdan keyin qisqa izoh ko'rsatiladi.
          </p>
        </div>

        {answeredCount > 0 && (
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Qayta ishlash
          </button>
        )}
      </div>

      {!initialGradeOnly && tests.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {tests
            .slice()
            .sort((a, b) => a.grade - b.grade)
            .map((t) => {
              const isSelected = t.grade === activeTest.grade;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectGrade(t.grade)}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                    isSelected
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.grade}-sinf
                </button>
              );
            })}
        </div>
      )}

      <div className="space-y-4">
        {activeTest.questions.map((q, idx) => {
          const picked = answers[q.id];
          const answered = picked !== undefined;
          const isCorrect = answered && picked === q.correctIndex;

          return (
            <div
              key={q.id}
              className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3"
            >
              <div className="space-y-2">
                <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  <span className="text-[#2563EB] dark:text-blue-400 tabular-nums mr-1.5">{idx + 1}.</span>
                  {q.prompt}
                </p>
                {q.latex && (
                  <div className="rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 overflow-x-auto">
                    <MathFormula formula={q.latex} className="text-base" />
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-2">
                {q.options.map((opt, optIdx) => {
                  const chosenThis = picked === optIdx;
                  const rightOption = optIdx === q.correctIndex;
                  let btnClass =
                    'bg-white dark:bg-[#131C31] border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-[#2563EB]';
                  if (answered) {
                    if (rightOption) {
                      btnClass =
                        'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200';
                    } else if (chosenThis) {
                      btnClass =
                        'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200';
                    } else {
                      btnClass =
                        'bg-white/60 dark:bg-[#131C31]/60 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={`${q.id}_${optIdx}`}
                      type="button"
                      disabled={answered}
                      onClick={() => handlePickOption(q.id, optIdx)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-sm font-semibold transition-colors flex items-center justify-between gap-2 ${btnClass} ${
                        answered ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      <span className="min-w-0 break-words">
                        <span className="text-xs font-bold opacity-70 mr-2">
                          {String.fromCharCode(65 + optIdx)})
                        </span>
                        {opt}
                      </span>
                      {answered && rightOption && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      {answered && chosenThis && !rightOption && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {answered && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isCorrect
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-900'
                      : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900'
                  }`}
                >
                  <span className="font-bold mr-1">
                    {isCorrect ? "To'g'ri!" : "Noto'g'ri."}
                  </span>
                  {q.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {allAnswered && (
        <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="font-display text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
              Natija: {correctCount} / {totalCount} to'g'ri ({Math.round((correctCount / totalCount) * 100)}%)
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {correctCount === totalCount
                ? "A'lo natija! Bu mavzuni juda yaxshi o'zlashtirdingiz."
                : correctCount >= 3
                  ? "Yaxshi harakat! Xato savollar izohini yana bir bor ko'rib chiqing."
                  : "Darsdagi 2 ta yechilgan misolni qayta ko'rib, yana urinib ko'ring."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Qayta ishlash
          </button>
        </div>
      )}
    </div>
  );
}
