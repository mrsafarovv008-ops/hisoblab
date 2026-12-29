import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calculator,
  Clock,
  Flame,
  Hash,
  Link2,
  Puzzle,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Variable,
  X,
} from 'lucide-react';
import { Difficulty, DuelLobbyPublic, GameType, UserPrivate } from '../types';
import {
  GameQuestion,
  createFriendDuelRoom,
  fetchOpenDuelLobbies,
  finishGameSession,
  startGameSession,
  submitGameAnswer,
} from '../lib/api';
import { buildDuelInviteUrl, buildTelegramShareUrl, copyToClipboard } from '../lib/share';
import { MathFormula } from './MathFormula';
import { triggerCelebration } from '../lib/celebration';
import { TeacherDuelPanel } from './TeacherDuelPanel';
import { SampleTestPanel } from './SampleTestPanel';
import type { SampleGradeTest } from '../data/sampleGradesData';

export interface DuelState {
  status: 'idle' | 'waiting' | 'matched' | 'playing' | 'finished';
  roomId?: string;
  joinCode?: string;
  title?: string;
  groupName?: string;
  difficulty: Difficulty;
  timeLimitSec?: number;
  questionKey?: number;
  players: { uid: string; name: string; score: number; bonus?: number }[];
  index: number;
  total: number;
  question?: { prompt: string; latex?: string; options: number[] };
  lastRoundMsg?: string;
  lastExplanation?: string;
  winnerUid?: string | null;
  wrongLocked?: boolean;
}

interface GamesViewProps {
  user: UserPrivate | null;
  duelState: DuelState;
  onQueueDuel: (difficulty: Difficulty) => void;
  onJoinDuelRoom: (joinCode: string) => void;
  onCancelDuel: () => void;
  onAnswerDuel: (roomId: string, index: number, answer: number) => void;
  onPointsEarned: (points: number, gameType: GameType) => Promise<void>;
  onNotify: (title: string, body?: string) => void;
  onAssessmentActiveChange?: (active: boolean) => void;
  onRequireAuth: () => void;
  sampleTests?: SampleGradeTest[];
  initialJoinCode?: string | null;
  onConsumeInitialJoinCode?: () => void;
}

const GAMES: {
  id: GameType;
  title: string;
  desc: string;
  icon: typeof Calculator;
  accent: string;
}[] = [
  {
    id: 'quick_calc',
    title: 'Tezkor hisob',
    desc: "Og'zaki qo'shish, ayirish va ko'paytirish tezligini oshiring.",
    icon: Calculator,
    accent: 'text-[#2563EB] bg-blue-50 dark:bg-blue-950/40',
  },
  {
    id: 'equation',
    title: 'Tenglama yechish',
    desc: "Chiziqli va kvadrat tenglamalarda noma'lum x ni tez toping.",
    icon: Variable,
    accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40',
  },
  {
    id: 'logic',
    title: 'Mantiqiy jumboqlar',
    desc: 'Sonlar qatoridagi yashiringan qonuniyatni aniqlang.',
    icon: Puzzle,
    accent: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40',
  },
  {
    id: 'duel',
    title: '1 ga 1 bellashuv',
    desc: 'Haqiqiy raqib bilan jonli musobaqada g\'alaba qozoning.',
    icon: Swords,
    accent: 'text-rose-600 bg-rose-50 dark:bg-rose-950/40',
  },
];

const DIFFICULTIES: { id: Difficulty; label: string; meta: string }[] = [
  { id: 'easy', label: 'Oson', meta: '60 son · +15 ball' },
  { id: 'medium', label: "O'rta", meta: '75 son · +25 ball' },
  { id: 'hard', label: 'Qiyin', meta: '90 son · +40 ball' },
  { id: 'very_hard', label: 'Juda qiyin', meta: '105 son · +60 ball' },
];

export function GamesView({
  user,
  duelState,
  onQueueDuel,
  onJoinDuelRoom,
  onCancelDuel,
  onAnswerDuel,
  onPointsEarned,
  onNotify,
  onAssessmentActiveChange,
  onRequireAuth,
  sampleTests = [],
  initialJoinCode,
  onConsumeInitialJoinCode,
}: GamesViewProps) {
  const [section, setSection] = useState<'play' | 'teacher'>('play');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [activeGame, setActiveGame] = useState<Exclude<GameType, 'duel'> | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<GameQuestion | null>(null);
  const [totalQuestions, setTotalQuestions] = useState(8);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [finished, setFinished] = useState<{ score: number; receipt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const timerRef = useRef<number | null>(null);

  // Group Duel Lobbies
  const [lobbies, setLobbies] = useState<DuelLobbyPublic[]>([]);
  const [lobbiesLoading, setLobbiesLoading] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [creatingFriend, setCreatingFriend] = useState(false);

  // Active 1v1 Per-Question Timer
  const [duelTimeLeft, setDuelTimeLeft] = useState<number>(25);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCodeInput(initialJoinCode.toUpperCase());
      onConsumeInitialJoinCode?.();
    }
  }, [initialJoinCode, onConsumeInitialJoinCode]);

  const canBuildTeacherDuels = Boolean(
    user && !user.blocked && (user.role === 'admin' || (user.role === 'teacher' && user.teacherApproved)),
  );

  const refreshLobbies = useCallback(async () => {
    if (!user) return;
    setLobbiesLoading(true);
    try {
      const list = await fetchOpenDuelLobbies();
      setLobbies(list);
    } catch {
      // ignore offline
    } finally {
      setLobbiesLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) refreshLobbies();
  }, [user, refreshLobbies]);

  useEffect(() => {
    if (duelState.status !== 'playing' || !duelState.question) return;
    setDuelTimeLeft(duelState.timeLimitSec || 25);
    const id = window.setInterval(() => {
      setDuelTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [duelState.status, duelState.index, duelState.questionKey, duelState.timeLimitSec, duelState.question]);

  useEffect(() => {
    const soloActive = Boolean(activeGame && !finished);
    onAssessmentActiveChange?.(soloActive);
    return () => {
      onAssessmentActiveChange?.(false);
    };
  }, [activeGame, finished, onAssessmentActiveChange]);

  useEffect(() => {
    if (!activeGame || !sessionId || finished) return;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          finishGameSession(sessionId)
            .then(async (res) => {
              setFinished({ score: res.totalScore, receipt: res.receipt });
              if (res.totalScore > 0) {
                triggerCelebration('big');
                await onPointsEarned(res.totalScore, activeGame);
              }
            })
            .catch(() => {});
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeGame, sessionId, finished, onPointsEarned]);

  async function handleStartSolo(gameType: Exclude<GameType, 'duel'>) {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setErr('');
    setFinished(null);
    setFeedback(null);
    setScore(0);
    setCombo(0);
    try {
      const start = await startGameSession(gameType, difficulty, user.grade || 8);
      setActiveGame(gameType);
      setSessionId(start.sessionId);
      setQuestion(start.question);
      setTotalQuestions(start.totalQuestions);
      setTimeLeft(start.durationSec);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "O'yinni boshlab bo'lmadi.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateFriendDuel() {
    if (!user) {
      onRequireAuth();
      return;
    }
    setCreatingFriend(true);
    setErr('');
    try {
      const { joinCode } = await createFriendDuelRoom(difficulty);
      const url = buildDuelInviteUrl(joinCode);
      const copied = await copyToClipboard(url);
      onNotify(
        copied ? 'Taklif havolasi nusxalandi!' : `Bellashuv kodi: ${joinCode}`,
        copied ? "Do'stingizga yuboring — kirishi bilan bellashuv boshlanadi." : url,
      );
      onJoinDuelRoom(joinCode);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Havola yaratib bo'lmadi.");
    } finally {
      setCreatingFriend(false);
    }
  }

  async function handlePickOption(opt: number) {
    if (!sessionId || !question || busy || !activeGame) return;
    setBusy(true);
    setErr('');
    try {
      const res = await submitGameAnswer(sessionId, opt, question.index);
      setScore(res.totalScore);
      setCombo(res.combo);
      setFeedback({
        correct: res.correct,
        text: res.correct ? `To'g'ri! +${res.pointsAwarded} ball` : `Xato. To'g'ri javob: ${res.correctAnswer}`,
      });
      if (res.correct) triggerCelebration('small');

      if (res.finished) {
        if (timerRef.current) clearInterval(timerRef.current);
        setFinished({ score: res.totalScore, receipt: res.receipt || '' });
        if (res.totalScore > 0) {
          triggerCelebration('big');
          await onPointsEarned(res.totalScore, activeGame);
        }
      } else if (res.nextQuestion) {
        setTimeout(() => {
          setQuestion(res.nextQuestion!);
          setFeedback(null);
          setBusy(false);
        }, 420);
        return;
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Xatolik yuz berdi.');
    } finally {
      setBusy(false);
    }
  }

  function closeSolo() {
    if (timerRef.current) clearInterval(timerRef.current);
    setActiveGame(null);
    setSessionId(null);
    setQuestion(null);
    setFinished(null);
  }

  // Real-time 1v1 Duel View
  if (duelState.status !== 'idle') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-8 animate-soft-pop">
        <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Swords className="w-6 h-6 text-rose-500" />
              1 ga 1 bellashuv
            </h2>
            <button
              type="button"
              onClick={onCancelDuel}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer flex items-center gap-1"
            >
              <X className="w-4 h-4" />
              Chiqish
            </button>
          </div>

          {duelState.status === 'waiting' && (
            <div className="py-10 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center animate-pulse">
                <Swords className="w-7 h-7" />
              </div>
              <p className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Raqib kutilmoqda...
              </p>
              {duelState.joinCode ? (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {duelState.title} · {duelState.groupName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Taklif kodi: <span className="font-mono font-extrabold text-[#2563EB] dark:text-blue-400">{duelState.joinCode}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyToClipboard(buildDuelInviteUrl(duelState.joinCode!));
                        onNotify(ok ? 'Havola nusxalandi!' : 'Havolani nusxalab bo\'lmadi');
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Link2 className="w-4 h-4" />
                      Havolani nusxalash
                    </button>
                    <a
                      href={`https://t.me/share/url?url=${encodeURIComponent(buildDuelInviteUrl(duelState.joinCode))}&text=${encodeURIComponent(`${user?.displayName || "Do'stingiz"} seni HisobLab 1 ga 1 bellashuvga chaqirmoqda!`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-4 h-4" />
                      Telegramda yuborish
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Daraja: {DIFFICULTIES.find((d) => d.id === duelState.difficulty)?.label}. Ikkinchi real foydalanuvchi ulanganda bellashuv avtomatik boshlanadi.
                </p>
              )}
              <button
                type="button"
                onClick={onCancelDuel}
                className="min-h-[44px] px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
            </div>
          )}

          {(duelState.status === 'matched' || duelState.status === 'playing') && (
            <div className="space-y-6">
              {(duelState.title || duelState.groupName) && (
                <p className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {duelState.title} {duelState.groupName ? `· ${duelState.groupName}` : ''}
                </p>
              )}
              <div className="grid grid-cols-2 gap-4">
                {duelState.players.map((p) => (
                  <div
                    key={p.uid}
                    className={`rounded-2xl p-4 border text-center ${
                      p.uid === user?.uid
                        ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-300 dark:border-blue-800'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{p.name}</p>
                    <p className="font-display text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                      {p.score}
                    </p>
                  </div>
                ))}
              </div>

              {duelState.lastRoundMsg && (
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                    {duelState.lastRoundMsg}
                  </p>
                  {duelState.lastExplanation && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Yechim: {duelState.lastExplanation}
                    </p>
                  )}
                </div>
              )}

              {duelState.question && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      Savol {duelState.index + 1} / {duelState.total}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        duelTimeLeft <= 7 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                      {duelTimeLeft} son
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-1000 ${
                        duelTimeLeft <= 7 ? 'bg-rose-500' : 'bg-[#2563EB]'
                      }`}
                      style={{
                        width: `${Math.max(0, Math.min(100, (duelTimeLeft / (duelState.timeLimitSec || 25)) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-2">
                    <p className="text-lg font-bold text-slate-900 dark:text-white">{duelState.question.prompt}</p>
                    {duelState.question.latex && <MathFormula formula={duelState.question.latex} className="text-2xl" />}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {duelState.question.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={duelState.wrongLocked || duelTimeLeft === 0}
                        onClick={() =>
                          duelState.roomId && onAnswerDuel(duelState.roomId, duelState.index, opt)
                        }
                        className="min-h-[60px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xl font-bold font-mono-nums text-slate-900 dark:text-white hover:border-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/30 disabled:opacity-50 cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {duelState.status === 'finished' && (
            <div className="text-center space-y-5 py-6">
              <Trophy className="w-12 h-12 mx-auto text-amber-500" />
              <h3 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                {duelState.winnerUid === user?.uid
                  ? "Tabriklaymiz, siz g'olib bo'ldingiz!"
                  : duelState.winnerUid === null
                    ? 'Durang natija!'
                    : "Bellashuv yakunlandi"}
              </h3>
              <div className="grid grid-cols-2 gap-4">
                {duelState.players.map((p) => (
                  <div key={p.uid} className="rounded-2xl bg-slate-50 dark:bg-slate-900 p-4">
                    <p className="text-sm font-semibold">{p.name}</p>
                    <p className="font-display text-2xl font-extrabold tabular-nums mt-1">{p.score} ball</p>
                    {p.bonus ? <p className="text-xs text-emerald-600 font-semibold">+{p.bonus} g'alaba bonusi</p> : null}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-3 justify-center">
                {user && (
                  <a
                    href={buildTelegramShareUrl(
                      user.displayName,
                      duelState.players.find((p) => p.uid === user.uid)?.score || 0,
                      '1 ga 1 bellashuv natijam',
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold inline-flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Telegramda ulashish
                  </a>
                )}
                <button
                  type="button"
                  onClick={onCancelDuel}
                  className="min-h-[48px] px-6 rounded-xl bg-[#2563EB] text-white font-semibold cursor-pointer"
                >
                  O'yinlarga qaytish
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Active Solo Game Arena
  if (activeGame && question) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-8 animate-soft-pop">
        <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-sm font-bold tabular-nums">
              <span className={`inline-flex items-center gap-1.5 ${timeLeft <= 10 ? 'text-rose-600' : 'text-slate-700 dark:text-slate-200'}`}>
                <Clock className="w-4 h-4" />
                {timeLeft} s
              </span>
              <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400">
                <Trophy className="w-4 h-4" />
                {score}
              </span>
              {combo >= 2 && (
                <span className="inline-flex items-center gap-1 text-orange-500">
                  <Flame className="w-4 h-4" />
                  x{combo}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={closeSolo}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              Chiqish
            </button>
          </div>

          {finished ? (
            <div className="py-8 text-center space-y-5">
              <Trophy className="w-14 h-14 mx-auto text-amber-500" />
              <div className="space-y-1">
                <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
                  Barakalla!
                </h2>
                <p className="text-base text-slate-600 dark:text-slate-300">
                  Server tomonidan tasdiqlangan natija:
                </p>
              </div>
              <div className="font-display text-5xl font-extrabold text-[#2563EB] dark:text-blue-400 tabular-nums">
                +{finished.score} ball
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Tekshiruv kodi: <span className="font-mono">{finished.receipt.slice(0, 12)}</span>
              </p>
              <div className="flex flex-wrap gap-3 justify-center pt-2">
                {user && (
                  <a
                    href={buildTelegramShareUrl(user.displayName, finished.score, "HisobLab o'yin natijam")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold inline-flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Telegramda ulashish
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleStartSolo(activeGame)}
                  className="min-h-[48px] px-6 rounded-xl bg-[#2563EB] text-white font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  Yana o'ynash
                </button>
                <button
                  type="button"
                  onClick={closeSolo}
                  className="min-h-[48px] px-6 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold cursor-pointer"
                >
                  Ro'yxatga qaytish
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] transition-all duration-300"
                  style={{ width: `${((question.index + 1) / totalQuestions) * 100}%` }}
                />
              </div>
              <p className="text-xs font-semibold text-center text-slate-500 dark:text-slate-400 tabular-nums">
                Savol {question.index + 1} / {totalQuestions}
              </p>

              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 text-center space-y-3">
                <p className="text-lg font-bold text-slate-900 dark:text-white">{question.prompt}</p>
                {question.latex && <MathFormula formula={question.latex} className="text-2xl md:text-3xl" />}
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
                    disabled={busy}
                    onClick={() => handlePickOption(opt)}
                    className="min-h-[64px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-2xl font-extrabold font-mono-nums text-slate-900 dark:text-white hover:border-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/30 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
                  >
                    {opt}
                  </button>
                ))}
              </div>

              {err && <p className="text-xs text-rose-600 text-center">{err}</p>}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
            Matematik o'yinlar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            Barcha ballar, vaqt va 1 ga 1 javoblar server tomonida tekshiriladi
          </p>
        </div>

        {canBuildTeacherDuels && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSection('play')}
              className={`min-h-[42px] px-4 rounded-xl text-sm font-bold cursor-pointer ${
                section === 'play'
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              O'yinlar
            </button>
            <button
              type="button"
              onClick={() => setSection('teacher')}
              className={`min-h-[42px] px-4 rounded-xl text-sm font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                section === 'teacher'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 text-indigo-700 dark:text-indigo-300'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              O'qituvchi / AI bellashuv
            </button>
          </div>
        )}
      </div>

      {section === 'teacher' && canBuildTeacherDuels && user ? (
        <TeacherDuelPanel
          user={user}
          onRoomOpened={() => {
            refreshLobbies();
          }}
          onNotify={onNotify}
        />
      ) : (
        <>
          {/* 4 Difficulty Levels (including Juda qiyin) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl">
            {DIFFICULTIES.map((d) => {
              const active = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDifficulty(d.id)}
                  className={`min-h-[56px] p-3 rounded-2xl border text-center transition-colors cursor-pointer ${
                    active
                      ? d.id === 'very_hard'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white dark:bg-[#131C31] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  <div className="font-display text-sm font-bold">{d.label}</div>
                  <div className={`text-[11px] mt-0.5 ${active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>
                    {d.meta}
                  </div>
                </button>
              );
            })}
          </div>

          {err && <p className="text-sm text-rose-600 dark:text-rose-400">{err}</p>}

          {/* 4 Game Cards */}
          <div className="grid sm:grid-cols-2 gap-5">
            {GAMES.map((g) => {
              const Icon = g.icon;
              return (
                <div
                  key={g.id}
                  className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${g.accent}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">{g.title}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{g.desc}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (!user) {
                          onRequireAuth();
                          return;
                        }
                        if (g.id === 'duel') {
                          onQueueDuel(difficulty);
                        } else {
                          handleStartSolo(g.id);
                        }
                      }}
                      className="w-full min-h-[48px] rounded-xl bg-[#2563EB] text-white font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
                    >
                      {g.id === 'duel' ? 'Tasodifiy raqib topish' : "O'yinni boshlash"}
                    </button>
                    {g.id === 'duel' && (
                      <button
                        type="button"
                        disabled={creatingFriend}
                        onClick={handleCreateFriendDuel}
                        className="w-full min-h-[44px] rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-[#2563EB] dark:text-blue-300 text-sm font-bold flex items-center justify-center gap-2 hover:bg-blue-100 dark:hover:bg-blue-900/40 cursor-pointer"
                      >
                        <Link2 className="w-4 h-4" />
                        {creatingFriend ? 'Yaratilmoqda...' : "Do'stni havola bilan chaqirish"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Group 1v1 Duels Section (Teacher-created & Verified AI) */}
          <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#2563EB]" />
                  Guruh bellashuvlari (1 ga 1)
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  O'qituvchingiz bergan 6 xonali kodni kiriting yoki ochiq bellashuvga qo'shiling. Ikkala o'yinchiga ham bir xil savollar beriladi.
                </p>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={refreshLobbies}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${lobbiesLoading ? 'animate-spin' : ''}`} />
                  Yangilash
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!user) {
                  onRequireAuth();
                  return;
                }
                const code = joinCodeInput.trim().toUpperCase();
                if (code.length < 4) {
                  setErr('Bellashuv kodini kiriting.');
                  return;
                }
                setErr('');
                onJoinDuelRoom(code);
              }}
              className="flex flex-wrap gap-2.5 max-w-md"
            >
              <div className="relative flex-1 min-w-[160px]">
                <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={10}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Masalan: AB12CD"
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono font-bold tracking-wider uppercase"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 cursor-pointer"
              >
                Kod bilan kirish
              </button>
            </form>

            {user && lobbies.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                {lobbies.map((lobby) => (
                  <div
                    key={lobby.joinCode}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5 text-[#2563EB] dark:text-blue-400">
                          {lobby.isSample && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                              Namuna
                            </span>
                          )}
                          <span>{lobby.groupName}</span>
                        </span>
                        <span className="font-mono text-slate-500">{lobby.joinCode}</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {lobby.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {lobby.topic} · {DIFFICULTIES.find((d) => d.id === lobby.difficulty)?.label} · {lobby.questionCount} savol · {lobby.questionTimeSec} son
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lobby.isSample ? "Guruhsiz ochiq bellashuv · " : ''}O'qituvchi: {lobby.teacherName} · {lobby.source === 'ai' ? 'AI (tasdiqlangan)' : lobby.source === 'mixed' ? "O'qituvchi + AI" : "O'qituvchi"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJoinDuelRoom(lobby.joinCode)}
                      className="w-full min-h-[40px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 cursor-pointer"
                    >
                      {lobby.waitingCount > 0 ? `Bellashuvga kirish (${lobby.waitingCount} kutmoqda)` : "Bellashuvga qo'shilish"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {user && !lobbiesLoading && lobbies.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hozircha ochiq guruh bellashuvlari yo'q. Kod olgan bo'lsangiz, yuqoriga kiriting.
              </p>
            )}
          </div>

          {sampleTests.length > 0 && (
            <SampleTestPanel
              tests={sampleTests}
              defaultGrade={user?.grade || 8}
              onAssessmentActiveChange={onAssessmentActiveChange}
            />
          )}
        </>
      )}
    </div>
  );
}
