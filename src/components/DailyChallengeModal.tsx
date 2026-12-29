import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Flame, Send, ShieldCheck, Trophy, X } from 'lucide-react';
import { UserPrivate } from '../types';
import { GameQuestion, startDailyChallenge, submitDailyAnswer } from '../lib/api';
import { MathFormula } from './MathFormula';
import { triggerCelebration } from '../lib/celebration';
import { buildTelegramShareUrl } from '../lib/share';

interface DailyChallengeModalProps {
  open: boolean;
  user: UserPrivate | null;
  onClose: () => void;
  onCompleted: (pointsAwarded: number, dailyStreak: number) => void;
  onRequireAuth: () => void;
}

export function DailyChallengeModal({
  open,
  user,
  onClose,
  onCompleted,
  onRequireAuth,
}: DailyChallengeModalProps) {
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<GameQuestion | null>(null);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [timeLeft, setTimeLeft] = useState(300);
  const [practiceOnly, setPracticeOnly] = useState(false);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    correctCount: number;
    totalQuestions: number;
    pointsAwarded: number;
    dailyStreak: number;
    practiceOnly: boolean;
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setResult(null);
    setFeedback(null);
    startDailyChallenge(user.grade || 8)
      .then((res) => {
        if (cancelled) return;
        setSessionId(res.sessionId);
        setQuestion(res.question);
        setTotalQuestions(res.totalQuestions);
        setTimeLeft(res.durationSec);
        setPracticeOnly(res.practiceOnly);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Topshiriqni yuklab bo'lmadi. Internetni tekshiring.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  useEffect(() => {
    if (!open || !sessionId || result || loading) return;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [open, sessionId, result, loading]);

  if (!open) return null;

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  async function handleAnswer(opt: number) {
    if (!sessionId || !question || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await submitDailyAnswer(sessionId, opt, question.index);
      setFeedback({
        correct: res.correct,
        text: res.correct ? "To'g'ri! Zo'r ketayapsiz!" : `Xato. To'g'ri javob: ${res.correctAnswer}`,
      });
      if (res.correct) triggerCelebration('small');

      if (res.finished) {
        if (timerRef.current) clearInterval(timerRef.current);
        const pts = res.pointsAwardedTotal ?? 0;
        const streak = res.dailyStreak ?? 0;
        setResult({
          correctCount: res.correctCount,
          totalQuestions: res.totalQuestions || totalQuestions,
          pointsAwarded: pts,
          dailyStreak: streak,
          practiceOnly: Boolean(res.practiceOnly),
        });
        if (!res.practiceOnly && pts > 0) {
          triggerCelebration('big');
          onCompleted(pts, streak);
        }
        setBusy(false);
      } else if (res.nextQuestion) {
        window.setTimeout(() => {
          setQuestion(res.nextQuestion!);
          setFeedback(null);
          setBusy(false);
        }, 420);
      } else {
        setBusy(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Javob yuborilmadi. Qayta urinib ko'ring.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-5 animate-soft-pop max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
              Bugungi 5 daqiqalik masala
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              {practiceOnly ? "Mashq rejimi (bugungi ball olingan)" : "Ball va ketma-ket kunlar serverda saqlanadi"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user ? (
          <div className="py-6 text-center space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Kunlik masalani yechib ball va ketma-ket kunlar yig'ish uchun avval tizimga kiring (1 daqiqa).
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequireAuth();
              }}
              className="w-full min-h-[48px] rounded-xl bg-[#2563EB] text-white font-bold hover:bg-blue-700 cursor-pointer"
            >
              Kirish / Boshlash
            </button>
          </div>
        ) : loading ? (
          <div className="py-10 text-center text-sm text-slate-500">Topshiriq tayyorlanmoqda...</div>
        ) : result ? (
          <div className="py-4 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
              {result.practiceOnly ? <CheckCircle2 className="w-9 h-9" /> : <Trophy className="w-9 h-9" />}
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                {result.practiceOnly ? "Mashq yakunlandi!" : "Zo'r! Bugungi vazifa bajarildi!"}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                To'g'ri javoblar: <strong>{result.correctCount} / {result.totalQuestions}</strong>
              </p>
            </div>
            {!result.practiceOnly && (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Qo'shilgan ball</p>
                  <p className="font-display text-2xl font-extrabold text-[#2563EB] dark:text-blue-400 tabular-nums">
                    +{result.pointsAwarded}
                  </p>
                </div>
                <div className="rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Kunlik seriya</p>
                  <p className="font-display text-2xl font-extrabold text-orange-600 dark:text-orange-400 flex items-center justify-center gap-1 tabular-nums">
                    <Flame className="w-5 h-5" />
                    {result.dailyStreak} kun
                  </p>
                </div>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={buildTelegramShareUrl(
                  user.displayName,
                  result.practiceOnly ? user.points : result.pointsAwarded,
                  result.practiceOnly ? "HisobLab umumiy ballim" : "Bugungi 5 daqiqalik masala",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[48px] rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                Telegramda ulashish
              </a>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-bold cursor-pointer"
              >
                Tayyor
              </button>
            </div>
          </div>
        ) : question ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">
                Savol {question.index + 1} / {totalQuestions}
              </span>
              <span className={`inline-flex items-center gap-1 ${timeLeft <= 30 ? 'text-rose-600' : 'text-slate-700 dark:text-slate-200'}`}>
                <Clock className="w-4 h-4" />
                {formattedTime}
              </span>
            </div>

            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#2563EB] transition-all duration-300"
                style={{ width: `${((question.index + 1) / totalQuestions) * 100}%` }}
              />
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-2.5">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{question.prompt}</p>
              {question.latex && <MathFormula formula={question.latex} className="text-2xl" />}
            </div>

            {feedback && (
              <p
                className={`text-center text-sm font-bold ${
                  feedback.correct ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {feedback.text}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              {question.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={busy || timeLeft === 0}
                  onClick={() => handleAnswer(opt)}
                  className="min-h-[60px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-2xl font-extrabold font-mono-nums text-slate-900 dark:text-white hover:border-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/30 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
                >
                  {opt}
                </button>
              ))}
            </div>

            {error && <p className="text-xs text-rose-600 dark:text-rose-400 text-center">{error}</p>}
          </div>
        ) : (
          <div className="py-6 text-center space-y-3">
            <p className="text-sm text-rose-600 dark:text-rose-400">{error || "Xatolik yuz berdi."}</p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold cursor-pointer"
            >
              Yopish
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
