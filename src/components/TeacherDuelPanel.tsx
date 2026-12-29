import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Link2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { buildDuelInviteUrl, copyToClipboard } from '../lib/share';
import {
  Difficulty,
  DuelQuestionItem,
  DuelSet,
  MathTopic,
  UserPrivate,
} from '../types';
import { db } from '../lib/firebase';
import {
  closeTeacherDuelRoom,
  generateAiDuelQuestions,
  openTeacherDuelRoom,
  verifyDuelQuestion,
} from '../lib/api';
import { MathFormula } from './MathFormula';

interface TeacherDuelPanelProps {
  user: UserPrivate;
  onRoomOpened: (joinCode: string, groupName: string) => void;
  onNotify: (title: string, body?: string) => void;
}

const TOPICS: MathTopic[] = ['Algebra', 'Geometriya', 'Mantiq', 'Trigonometriya', 'Ehtimollik'];
const DIFFICULTY_OPTIONS: { id: Difficulty; label: string }[] = [
  { id: 'easy', label: 'Oson' },
  { id: 'medium', label: "O'rta" },
  { id: 'hard', label: 'Qiyin' },
  { id: 'very_hard', label: 'Juda qiyin' },
];

function makeDistractors(answer: number): number[] {
  const set = new Set<number>([answer]);
  const baseSpread = Math.max(3, Math.round(Math.abs(answer) * 0.25) || 5);
  let step = 1;
  while (set.size < 4 && step < 40) {
    const delta = ((step * 3) % baseSpread) + 1;
    const candidate = step % 2 === 0 ? answer + delta : answer - delta;
    set.add(Number(candidate.toFixed(2)));
    step += 1;
  }
  return Array.from(set).sort(() => Math.random() - 0.5);
}

function parseOptionsInput(raw: string): number[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => Number(s));
}

export function TeacherDuelPanel({ user, onRoomOpened, onNotify }: TeacherDuelPanelProps) {
  const [mode, setMode] = useState<'manual' | 'ai'>('manual');
  const [title, setTitle] = useState('');
  const [groupName, setGroupName] = useState('');
  const [topic, setTopic] = useState<MathTopic>('Algebra');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [questionTimeSec, setQuestionTimeSec] = useState(30);

  // Manual question draft
  const [mPrompt, setMPrompt] = useState('');
  const [mLatex, setMLatex] = useState('');
  const [mExpression, setMExpression] = useState('');
  const [mAnswer, setMAnswer] = useState('');
  const [mOptionsText, setMOptionsText] = useState('');
  const [mExplanation, setMExplanation] = useState('');

  // AI generation draft
  const [aiCount, setAiCount] = useState(4);
  const [aiBusy, setAiBusy] = useState(false);
  const [rateInfo, setRateInfo] = useState<{ remainingShort: number; remainingDaily: number } | null>(null);

  // Question queue
  const [questions, setQuestions] = useState<DuelQuestionItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    prompt: string;
    latex: string;
    expression: string;
    answer: string;
    optionsText: string;
    explanation: string;
  } | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Saved sets (teacher-private Firestore docs)
  const [savedSets, setSavedSets] = useState<DuelSet[]>([]);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadMySets = useCallback(async () => {
    try {
      const q = query(collection(db, 'duelSets'), where('teacherId', '==', user.uid));
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DuelSet, 'id'>) }))
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      setSavedSets(list);
    } catch {
      // ignore if empty or offline
    }
  }, [user.uid]);

  useEffect(() => {
    loadMySets();
  }, [loadMySets]);

  function handleAutoFillOptions() {
    const num = Number(mAnswer);
    if (!Number.isFinite(num)) {
      setError("Avval to'g'ri javobni son ko'rinishida kiriting.");
      return;
    }
    setError('');
    setMOptionsText(makeDistractors(num).join(', '));
  }

  async function handleAddManualQuestion(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const prompt = mPrompt.trim();
    const answer = Number(mAnswer);
    if (prompt.length < 3) {
      setError('Savol matnini kamida 3 ta belgi bilan kiriting.');
      return;
    }
    if (!Number.isFinite(answer)) {
      setError("To'g'ri javob yaroqli son bo'lishi kerak.");
      return;
    }
    const opts = mOptionsText.trim() ? parseOptionsInput(mOptionsText) : makeDistractors(answer);
    if (opts.length !== 4 || new Set(opts).size !== 4 || !opts.some((n) => Math.abs(n - answer) < 1e-5)) {
      setError("Variantlar roppa-rosa 4 ta takrorlanmas son bo'lishi va to'g'ri javobni o'z ichiga olishi shart.");
      return;
    }

    const tempId = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setVerifyingId(tempId);
    try {
      const check = await verifyDuelQuestion({
        prompt,
        latex: mLatex.trim() || undefined,
        expression: mExpression.trim() || undefined,
        options: opts,
        answer,
        source: 'teacher',
      });
      const item: DuelQuestionItem = {
        id: tempId,
        prompt,
        latex: mLatex.trim() || undefined,
        expression: mExpression.trim() || undefined,
        options: opts,
        answer,
        explanation: mExplanation.trim() || undefined,
        source: 'teacher',
        verificationStatus: check.verificationStatus,
        verificationNote: check.verificationNote,
        approved: check.verificationStatus === 'verified',
      };
      setQuestions((prev) => [...prev, item]);
      setMPrompt('');
      setMLatex('');
      setMExpression('');
      setMAnswer('');
      setMOptionsText('');
      setMExplanation('');
      if (check.verificationStatus === 'suspicious') {
        onNotify('Savol tekshiruvdan o‘tmadi', check.verificationNote);
      } else {
        onNotify("Savol qo'shildi");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Savolni tekshirib bo'lmadi.");
    } finally {
      setVerifyingId(null);
    }
  }

  async function handleGenerateAi() {
    setError('');
    setAiBusy(true);
    try {
      const res = await generateAiDuelQuestions({ topic, difficulty, count: aiCount });
      setQuestions((prev) => [...prev, ...res.questions]);
      setRateInfo(res.rateLimit);
      onNotify(
        'AI savollar tayyor',
        `${res.verifiedCount} ta tasdiqlandi, ${res.suspiciousCount} ta shubhali (tekshiruv uchun belgilandi).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI savollarini yaratib bo'lmadi.");
    } finally {
      setAiBusy(false);
    }
  }

  function startEdit(q: DuelQuestionItem) {
    setEditingId(q.id);
    setEditDraft({
      prompt: q.prompt,
      latex: q.latex || '',
      expression: q.expression || '',
      answer: String(q.answer),
      optionsText: q.options.join(', '),
      explanation: q.explanation || '',
    });
  }

  async function saveEditAndVerify(id: string, source: 'teacher' | 'ai') {
    if (!editDraft) return;
    setError('');
    const answer = Number(editDraft.answer);
    const opts = parseOptionsInput(editDraft.optionsText);
    if (!editDraft.prompt.trim() || !Number.isFinite(answer)) {
      setError("Savol matni va sonli javob to'g'ri kiritilishi kerak.");
      return;
    }
    if (opts.length !== 4 || new Set(opts).size !== 4 || !opts.some((n) => Math.abs(n - answer) < 1e-5)) {
      setError("4 ta takrorlanmas sonli variant va ular orasida to'g'ri javob bo'lishi shart.");
      return;
    }
    setVerifyingId(id);
    try {
      const check = await verifyDuelQuestion({
        prompt: editDraft.prompt.trim(),
        latex: editDraft.latex.trim() || undefined,
        expression: editDraft.expression.trim() || undefined,
        options: opts,
        answer,
        source: editDraft.expression.trim() ? source : 'teacher',
      });
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === id
            ? {
                ...q,
                prompt: editDraft.prompt.trim(),
                latex: editDraft.latex.trim() || undefined,
                expression: editDraft.expression.trim() || undefined,
                answer,
                options: opts,
                explanation: editDraft.explanation.trim() || undefined,
                verificationStatus: check.verificationStatus,
                verificationNote: check.verificationNote,
                approved: check.verificationStatus === 'verified' ? true : false,
              }
            : q,
        ),
      );
      setEditingId(null);
      setEditDraft(null);
      onNotify(
        check.verificationStatus === 'verified' ? 'Savol tahrirlandi va tasdiqlandi' : 'Savol hali shubhali',
        check.verificationNote,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tekshirishda xatolik.");
    } finally {
      setVerifyingId(null);
    }
  }

  async function reverifyQuestion(q: DuelQuestionItem) {
    setVerifyingId(q.id);
    setError('');
    try {
      const check = await verifyDuelQuestion({
        prompt: q.prompt,
        latex: q.latex,
        expression: q.expression,
        options: q.options,
        answer: q.answer,
        source: q.source,
      });
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === q.id
            ? {
                ...item,
                verificationStatus: check.verificationStatus,
                verificationNote: check.verificationNote,
                approved: check.verificationStatus === 'verified' ? item.approved : false,
              }
            : item,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Qayta tekshirib bo'lmadi.");
    } finally {
      setVerifyingId(null);
    }
  }

  function toggleApprove(id: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        if (q.verificationStatus === 'suspicious') return q;
        return { ...q, approved: !q.approved };
      }),
    );
  }

  function removeQuestion(id: string) {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setEditDraft(null);
    }
  }

  const verifiedApprovedQuestions = questions.filter(
    (q) => q.verificationStatus === 'verified' && q.approved,
  );
  const suspiciousCount = questions.filter((q) => q.verificationStatus === 'suspicious').length;

  async function handleOpenGroupDuel() {
    setError('');
    if (title.trim().length < 3) {
      setError('Bellashuv nomini kiriting (kamida 3 ta belgi).');
      return;
    }
    if (groupName.trim().length < 2) {
      setError('Guruh nomini kiriting (masalan: 8-A sinf).');
      return;
    }
    if (verifiedApprovedQuestions.length < 1) {
      setError("Kamida 1 ta tekshirilgan va tasdiqlangan savol bo'lishi kerak.");
      return;
    }

    setOpening(true);
    try {
      const setRef = doc(collection(db, 'duelSets'));
      const { lobby } = await openTeacherDuelRoom({
        setId: setRef.id,
        title: title.trim(),
        groupName: groupName.trim(),
        topic,
        difficulty,
        questionTimeSec,
        questions: verifiedApprovedQuestions,
      });

      const hasTeacher = verifiedApprovedQuestions.some((q) => q.source === 'teacher');
      const hasAi = verifiedApprovedQuestions.some((q) => q.source === 'ai');
      const source: 'teacher' | 'ai' | 'mixed' = hasTeacher && hasAi ? 'mixed' : hasAi ? 'ai' : 'teacher';

      // Save private teacher copy (strictly protected by Firestore rules: only teacher/admin can read!)
      await setDoc(setRef, {
        title: title.trim(),
        groupName: groupName.trim(),
        joinCode: lobby.joinCode,
        topic,
        difficulty,
        questionTimeSec,
        teacherId: user.uid,
        teacherName: user.displayName,
        source,
        status: 'open',
        questions: verifiedApprovedQuestions.map((q) => ({
          id: q.id,
          prompt: q.prompt,
          ...(q.latex ? { latex: q.latex } : {}),
          ...(q.expression ? { expression: q.expression } : {}),
          options: q.options,
          answer: q.answer,
          ...(q.explanation ? { explanation: q.explanation } : {}),
          source: q.source,
          verificationStatus: q.verificationStatus,
          ...(q.verificationNote ? { verificationNote: q.verificationNote } : {}),
          approved: q.approved,
        })),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setQuestions([]);
      setTitle('');
      await loadMySets();
      onRoomOpened(lobby.joinCode, lobby.groupName);
      onNotify(
        `Guruh bellashuvi ochildi!`,
        `Kod: ${lobby.joinCode} (${lobby.groupName}). O'quvchilar shu kod orqali ulanadi.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bellashuvni ochib bo'lmadi.");
    } finally {
      setOpening(false);
    }
  }

  async function handleCloseSavedSet(set: DuelSet) {
    if (!set.joinCode) return;
    try {
      await closeTeacherDuelRoom(set.joinCode);
      await updateDoc(doc(db, 'duelSets', set.id), {
        status: 'closed',
        updatedAt: serverTimestamp(),
      });
      await loadMySets();
      onNotify('Bellashuv yopildi', `Kod: ${set.joinCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bellashuvni yopib bo'lmadi.");
    }
  }

  function copyCode(code: string) {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Room Metadata Card */}
      <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
              O'qituvchi bellashuv konstruktori
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              O'zingiz savol tuzing yoki AI yordamida yarating. Barcha javoblar serverda tekshiriladi va o'quvchiga oldindan yuborilmaydi.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Lock className="w-3.5 h-3.5" />
            Javoblar serverda maxfiy
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Bellashuv nomi
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Masalan: Kvadrat tenglamalar jangi"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Guruh nomi
            </label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="8-A sinf"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Mavzu
            </label>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value as MathTopic)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            >
              {TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Har bir savol vaqti (son)
            </label>
            <input
              type="number"
              min={15}
              max={120}
              value={questionTimeSec}
              onChange={(e) => setQuestionTimeSec(Math.min(120, Math.max(15, Number(e.target.value) || 30)))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm tabular-nums"
            />
          </div>
        </div>

        {/* Difficulty Selector */}
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Qiyinlik darajasi</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DIFFICULTY_OPTIONS.map((d) => {
              const active = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDifficulty(d.id)}
                  className={`min-h-[42px] px-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? d.id === 'very_hard'
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`min-h-[42px] px-4 rounded-xl text-sm font-bold cursor-pointer flex items-center gap-2 transition-colors ${
              mode === 'manual'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Plus className="w-4 h-4" />
            O'zim tuzaman
          </button>
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`min-h-[42px] px-4 rounded-xl text-sm font-bold cursor-pointer flex items-center gap-2 transition-colors ${
              mode === 'ai'
                ? 'bg-indigo-600 text-white'
                : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            AI (Gemini) bilan tuzish
          </button>
        </div>

        {/* Manual Builder Form */}
        {mode === 'manual' ? (
          <form onSubmit={handleAddManualQuestion} className="space-y-3">
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Savol matni
                </label>
                <input
                  type="text"
                  value={mPrompt}
                  onChange={(e) => setMPrompt(e.target.value)}
                  placeholder="Masalan: Tenglamani yeching: x ni toping"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  LaTeX formula (ixtiyoriy)
                </label>
                <input
                  type="text"
                  value={mLatex}
                  onChange={(e) => setMLatex(e.target.value)}
                  placeholder="3x - 7 = 14"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  To'g'ri javob (son)
                </label>
                <input
                  type="number"
                  step="any"
                  value={mAnswer}
                  onChange={(e) => setMAnswer(e.target.value)}
                  placeholder="7"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    4 ta variant (vergul bilan)
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoFillOptions}
                    className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Avto to'ldirish
                  </button>
                </div>
                <input
                  type="text"
                  value={mOptionsText}
                  onChange={(e) => setMOptionsText(e.target.value)}
                  placeholder="5, 7, 9, 11"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tekshiruv ifodasi (ixtiyoriy, server qayta hisoblaydi)
                </label>
                <input
                  type="text"
                  value={mExpression}
                  onChange={(e) => setMExpression(e.target.value)}
                  placeholder="3*x - 7 = 14 yoki (15*4)-12"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Qisqa yechim izohi (ixtiyoriy, raunddan keyin ko'rinadi)
                </label>
                <input
                  type="text"
                  value={mExplanation}
                  onChange={(e) => setMExplanation(e.target.value)}
                  placeholder="3x = 21, demak x = 7"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={verifyingId !== null}
              className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              Savolni ro'yxatga qo'shish
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nechta savol tuzilsin? (1–8)
                </label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={aiCount}
                  onChange={(e) => setAiCount(Math.min(8, Math.max(1, Number(e.target.value) || 3)))}
                  className="w-28 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm tabular-nums"
                />
              </div>
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleGenerateAi}
                className="min-h-[44px] px-5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
              >
                {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {aiBusy ? 'AI tuzmoqda va tekshirmoqda...' : 'AI savollar tuzish'}
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AI so'rovlari limitlangan (10 daqiqada 5 ta, kuniga 20 ta). Har bir AI javobi serverda qayta tekshiriladi va shubhali savollar bellashuvda ishlatilmaydi.
              {rateInfo && (
                <span className="ml-2 font-semibold text-slate-700 dark:text-slate-200">
                  Qolgan limit: {rateInfo.remainingShort}/5 (10 daq), {rateInfo.remainingDaily}/20 (kunlik).
                </span>
              )}
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Review & Approve Question Queue */}
      {questions.length > 0 && (
        <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Savollarni ko'rish va tasdiqlash ({verifiedApprovedQuestions.length}/{questions.length} tayyor)
              </h3>
              {suspiciousCount > 0 && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {suspiciousCount} ta shubhali savol topildi — ularni tahrirlab tekshiring yoki o'chirib tashlang.
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={opening || verifiedApprovedQuestions.length === 0}
              onClick={handleOpenGroupDuel}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
            >
              {opening ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />}
              Guruhga bellashuv ochish
            </button>
          </div>

          <div className="space-y-3">
            {questions.map((q, idx) => {
              const isEditing = editingId === q.id && editDraft;
              const isSuspicious = q.verificationStatus === 'suspicious';
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    isSuspicious
                      ? 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20'
                      : q.approved
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/10'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-slate-500">#{idx + 1}</span>
                      <span className={q.source === 'ai' ? 'text-indigo-600 dark:text-indigo-400' : 'text-blue-600 dark:text-blue-400'}>
                        {q.source === 'ai' ? 'AI (Gemini)' : "O'qituvchi"}
                      </span>
                      {isSuspicious ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Shubhali (ishlatilmaydi)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Serverda tasdiqlangan
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingId(null) : startEdit(q))}
                        className="min-h-[32px] px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        {isEditing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                        {isEditing ? 'Bekor' : 'Tahrirlash'}
                      </button>
                      <button
                        type="button"
                        disabled={verifyingId === q.id}
                        onClick={() => reverifyQuestion(q)}
                        className="min-h-[32px] px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${verifyingId === q.id ? 'animate-spin' : ''}`} />
                        Tekshirish
                      </button>
                      <button
                        type="button"
                        disabled={isSuspicious}
                        onClick={() => toggleApprove(q.id)}
                        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1 disabled:opacity-40 ${
                          q.approved
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {q.approved ? 'Tasdiqlangan' : 'Tasdiqlash'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeQuestion(q.id)}
                        aria-label="O'chirish"
                        className="min-h-[32px] min-w-[32px] rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isEditing && editDraft ? (
                    <div className="space-y-2.5 pt-2">
                      <input
                        type="text"
                        value={editDraft.prompt}
                        onChange={(e) => setEditDraft({ ...editDraft, prompt: e.target.value })}
                        placeholder="Savol matni"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editDraft.latex}
                          onChange={(e) => setEditDraft({ ...editDraft, latex: e.target.value })}
                          placeholder="LaTeX (ixtiyoriy)"
                          className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                        />
                        <input
                          type="text"
                          value={editDraft.expression}
                          onChange={(e) => setEditDraft({ ...editDraft, expression: e.target.value })}
                          placeholder="Tekshiruv ifodasi"
                          className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                        />
                      </div>
                      <div className="grid sm:grid-cols-3 gap-2">
                        <input
                          type="number"
                          step="any"
                          value={editDraft.answer}
                          onChange={(e) => setEditDraft({ ...editDraft, answer: e.target.value })}
                          placeholder="To'g'ri javob"
                          className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm tabular-nums"
                        />
                        <input
                          type="text"
                          value={editDraft.optionsText}
                          onChange={(e) => setEditDraft({ ...editDraft, optionsText: e.target.value })}
                          placeholder="4 ta variant (vergul bilan)"
                          className="sm:col-span-2 w-full min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                        />
                      </div>
                      <input
                        type="text"
                        value={editDraft.explanation}
                        onChange={(e) => setEditDraft({ ...editDraft, explanation: e.target.value })}
                        placeholder="Qisqa izoh"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      <button
                        type="button"
                        disabled={verifyingId === q.id}
                        onClick={() => saveEditAndVerify(q.id, q.source)}
                        className="min-h-[38px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Saqlash va serverda qayta tekshirish
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{q.prompt}</p>
                      {q.latex && (
                        <div className="py-1">
                          <MathFormula formula={q.latex} className="text-lg" />
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2 text-xs">
                        {q.options.map((opt, oi) => (
                          <span
                            key={`${q.id}_opt_${oi}`}
                            className={`px-2.5 py-1 rounded-lg font-mono-nums font-bold ${
                              Math.abs(opt - q.answer) < 1e-5
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {opt}
                          </span>
                        ))}
                      </div>
                      {q.explanation && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">Izoh: {q.explanation}</p>
                      )}
                      {q.verificationNote && (
                        <p className={`text-[11px] ${isSuspicious ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                          {q.verificationNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Teacher's Saved & Active Group Duels */}
      {savedSets.length > 0 && (
        <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-3">
          <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            Mening guruh bellashuvlarim
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {savedSets.map((s) => (
              <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{s.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {s.groupName} · {s.topic} · {DIFFICULTY_OPTIONS.find((d) => d.id === s.difficulty)?.label} · {s.questions.length} savol · {s.questionTimeSec} son/savol
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {s.joinCode && s.status === 'open' && (
                    <>
                      <button
                        type="button"
                        onClick={() => copyCode(s.joinCode!)}
                        className="min-h-[36px] px-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 font-mono text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedCode === s.joinCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {s.joinCode}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyToClipboard(buildDuelInviteUrl(s.joinCode!));
                          onNotify(ok ? 'Taklif havolasi nusxalandi!' : "Havolani nusxalab bo'lmadi");
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Havola
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCloseSavedSet(s)}
                        className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 cursor-pointer"
                      >
                        Yopish
                      </button>
                    </>
                  )}
                  {s.status === 'closed' && (
                    <span className="text-xs font-semibold text-slate-400">Yopilgan</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
