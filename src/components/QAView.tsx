import { useRef, useState } from 'react';
import { Award, CheckCircle2, Flag, ImagePlus, Plus, Send, Trash2, X } from 'lucide-react';
import { Answer, MathTopic, Question, ReportTargetType, UserPrivate } from '../types';
import { MathFormula } from './MathFormula';
import { Avatar } from './Avatar';
import { uploadFile } from '../lib/api';

interface QAViewProps {
  user: UserPrivate | null;
  questions: Question[];
  answersByQuestion: Record<string, Answer[]>;
  onCreateQuestion: (payload: {
    title: string;
    body: string;
    latexFormula?: string;
    imageUrl?: string;
    imageName?: string;
    topic: MathTopic;
    grade: number;
  }) => Promise<void>;
  onAddAnswer: (
    questionId: string,
    body: string,
    latexFormula?: string,
    imageUrl?: string,
    imageName?: string,
  ) => Promise<void>;
  onMarkBestAnswer: (question: Question, answer: Answer) => Promise<void>;
  onDeleteQuestion: (questionId: string) => Promise<void>;
  onDeleteAnswer: (questionId: string, answerId: string) => Promise<void>;
  onReportTarget: (targetType: ReportTargetType, targetId: string, targetName: string) => void;
  onRequireAuth: () => void;
}

const TOPICS: ('Barchasi' | MathTopic)[] = ['Barchasi', 'Algebra', 'Geometriya', 'Mantiq', 'Trigonometriya', 'Ehtimollik'];
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function QAView({
  user,
  questions,
  answersByQuestion,
  onCreateQuestion,
  onAddAnswer,
  onMarkBestAnswer,
  onDeleteQuestion,
  onDeleteAnswer,
  onReportTarget,
  onRequireAuth,
}: QAViewProps) {
  const [topicFilter, setTopicFilter] = useState<'Barchasi' | MathTopic>('Barchasi');
  const [selectedId, setSelectedId] = useState<string | null>(questions[0]?.id || null);
  const [askOpen, setAskOpen] = useState(false);

  // Ask modal state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [latex, setLatex] = useState('');
  const [topic, setTopic] = useState<MathTopic>('Algebra');
  const [grade, setGrade] = useState(8);
  const [qImage, setQImage] = useState<{ fileUrl: string; fileName: string } | null>(null);
  const [qUploading, setQUploading] = useState(false);
  const [askErr, setAskErr] = useState('');
  const qFileRef = useRef<HTMLInputElement>(null);

  // Answer form state
  const [answerText, setAnswerText] = useState('');
  const [answerLatex, setAnswerLatex] = useState('');
  const [aImage, setAImage] = useState<{ fileUrl: string; fileName: string } | null>(null);
  const [aUploading, setAUploading] = useState(false);
  const [answerErr, setAnswerErr] = useState('');
  const aFileRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);

  const filteredQuestions = questions.filter((q) => topicFilter === 'Barchasi' || q.topic === topicFilter);
  const selected =
    filteredQuestions.find((q) => q.id === selectedId) || filteredQuestions[0] || null;
  const answers = selected ? answersByQuestion[selected.id] || [] : [];

  const canBestSelect = Boolean(
    user &&
      selected &&
      !user.blocked &&
      ((user.role === 'teacher' && user.teacherApproved) ||
        user.role === 'admin' ||
        user.uid === selected.authorId),
  );

  async function handleImagePick(
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'question' | 'answer',
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    const setErr = target === 'question' ? setAskErr : setAnswerErr;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setErr('Faqat JPG, PNG yoki WebP rasm biriktirish mumkin.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErr('Rasm hajmi 5 MB dan oshmasligi kerak.');
      return;
    }
    setErr('');
    if (target === 'question') setQUploading(true);
    else setAUploading(true);
    try {
      const uploaded = await uploadFile(file, 'qa');
      if (target === 'question') setQImage({ fileUrl: uploaded.fileUrl, fileName: uploaded.fileName });
      else setAImage({ fileUrl: uploaded.fileUrl, fileName: uploaded.fileName });
    } catch (err) {
      setErr(err instanceof Error ? err.message : 'Rasm yuklanmadi.');
    } finally {
      if (target === 'question') setQUploading(false);
      else setAUploading(false);
    }
  }

  async function handleAsk() {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (user.blocked) {
      setAskErr('Hisobingiz bloklangan.');
      return;
    }
    if (title.trim().length < 5 || body.trim().length < 5) {
      setAskErr("Savol sarlavhasi va matnini (kamida 5 ta belgi) to'liq kiriting.");
      return;
    }
    setSaving(true);
    setAskErr('');
    try {
      await onCreateQuestion({
        title: title.trim(),
        body: body.trim(),
        latexFormula: latex.trim(),
        imageUrl: qImage?.fileUrl || '',
        imageName: qImage?.fileName || '',
        topic,
        grade,
      });
      setAskOpen(false);
      setTitle('');
      setBody('');
      setLatex('');
      setQImage(null);
    } catch (err) {
      setAskErr(err instanceof Error ? err.message : 'Savol saqlanmadi.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSendAnswer() {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (user.blocked) {
      setAnswerErr('Hisobingiz bloklangan.');
      return;
    }
    if (!selected || answerText.trim().length < 2) {
      setAnswerErr('Kamida 2 ta belgidan iborat javob yozing.');
      return;
    }
    setSaving(true);
    setAnswerErr('');
    try {
      await onAddAnswer(
        selected.id,
        answerText.trim(),
        answerLatex.trim(),
        aImage?.fileUrl || '',
        aImage?.fileName || '',
      );
      setAnswerText('');
      setAnswerLatex('');
      setAImage(null);
    } catch (err) {
      setAnswerErr(err instanceof Error ? err.message : 'Javob yuborilmadi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
            Savol-javob
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Mavzu bo'yicha savol bering, rasm biriktiring — o'qituvchi eng yaxshi javobni belgilaydi
          </p>
        </div>
        <button
          type="button"
          disabled={Boolean(user?.blocked)}
          onClick={() => (user ? setAskOpen(true) : onRequireAuth())}
          className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Savol berish
        </button>
      </div>

      {/* Topic Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTopicFilter(t)}
            className={`min-h-[40px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              topicFilter === t
                ? 'bg-[#2563EB] text-white'
                : 'bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          {filteredQuestions.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Bu mavzuda hali savollar yo'q.
            </div>
          ) : (
            filteredQuestions.map((q) => {
              const active = selected?.id === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedId(q.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer space-y-2 ${
                    active
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#2563EB] dark:border-blue-500'
                      : 'bg-white dark:bg-[#131C31] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{q.grade}-sinf · {q.topic}</span>
                    {q.bestAnswerId && (
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Hal qilingan
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {q.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {q.authorName} · {q.answersCount} javob
                    {q.imageUrl ? ' · Rasm ilova' : ''}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {selected ? (
            <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-6">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selected.grade}-sinf · {selected.topic} · {selected.authorName}
                    </p>
                    <h2 className="font-display text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
                      {selected.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {(user?.role === 'admin' || user?.uid === selected.authorId) && (
                      <button
                        type="button"
                        onClick={() => onDeleteQuestion(selected.id)}
                        aria-label="Savolni o'chirish"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onReportTarget('question', selected.id, selected.title)}
                      aria-label="Shikoyat qilish"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">{selected.body}</p>
                {selected.latexFormula && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                    <MathFormula formula={selected.latexFormula} />
                  </div>
                )}
                {selected.imageUrl && (
                  <a href={selected.imageUrl} target="_blank" rel="noopener noreferrer" className="block">
                    <img
                      src={selected.imageUrl}
                      alt={selected.imageName || 'Savol rasmi'}
                      className="max-h-72 rounded-2xl border border-slate-200 dark:border-slate-700 object-contain bg-slate-50 dark:bg-slate-900"
                    />
                  </a>
                )}
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Javoblar ({answers.length})
                </h3>
                {answers.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Hali javob yozilmagan. Birinchi bo'lib yordam bering.
                  </p>
                ) : (
                  answers.map((ans) => {
                    const showBestButton = canBestSelect && !ans.isBest;
                    const canDeleteAns = user && (user.role === 'admin' || user.uid === ans.authorId);
                    return (
                      <div
                        key={ans.id}
                        className={`rounded-2xl border p-4 space-y-3 ${
                          ans.isBest
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800'
                            : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={ans.authorName} size="sm" />
                            <div>
                              <p className="text-sm font-bold text-slate-900 dark:text-white">{ans.authorName}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {ans.authorRole === 'teacher' ? "O'qituvchi" : ans.authorRole === 'admin' ? 'Admin' : "O'quvchi"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {ans.isBest ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                <Award className="w-4 h-4" />
                                Eng yaxshi javob
                              </span>
                            ) : (
                              showBestButton && (
                                <button
                                  type="button"
                                  onClick={() => onMarkBestAnswer(selected, ans)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                                >
                                  Eng yaxshi deb belgilash
                                </button>
                              )
                            )}
                            {user?.uid !== ans.authorId && (
                              <button
                                type="button"
                                aria-label="Javob ustidan shikoyat"
                                onClick={() => onReportTarget('answer', ans.id, `${ans.authorName} javobi`)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              >
                                <Flag className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDeleteAns && (
                              <button
                                type="button"
                                aria-label="Javobni o'chirish"
                                onClick={() => onDeleteAnswer(selected.id, ans.id)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">{ans.body}</p>
                        {ans.latexFormula && <MathFormula formula={ans.latexFormula} className="text-sm" />}
                        {ans.imageUrl && (
                          <a href={ans.imageUrl} target="_blank" rel="noopener noreferrer" className="block">
                            <img
                              src={ans.imageUrl}
                              alt={ans.imageName || 'Javob rasmi'}
                              className="max-h-60 rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-white dark:bg-slate-900"
                            />
                          </a>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add Answer Form */}
              {user?.blocked ? (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
                  Hisobingiz admin tomonidan bloklangan. Javob yozish cheklangan.
                </div>
              ) : (
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <textarea
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    rows={3}
                    maxLength={3000}
                    placeholder="Yordamchi javobingizni yozing..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {aImage && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-2.5 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={aImage.fileUrl} alt={aImage.fileName} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                        <span className="truncate font-semibold text-blue-700 dark:text-blue-300">{aImage.fileName}</span>
                      </div>
                      <button type="button" onClick={() => setAImage(null)} className="text-slate-500 hover:text-rose-600 cursor-pointer">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      value={answerLatex}
                      onChange={(e) => setAnswerLatex(e.target.value)}
                      maxLength={500}
                      placeholder="LaTeX formula (ixtiyoriy)"
                      className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm font-mono text-slate-900 dark:text-white"
                    />
                    <input
                      ref={aFileRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={(e) => handleImagePick(e, 'answer')}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={aUploading}
                      onClick={() => aFileRef.current?.click()}
                      className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <ImagePlus className="w-4 h-4" />
                      {aUploading ? 'Yuklanmoqda...' : 'Rasm'}
                    </button>
                    <button
                      type="button"
                      disabled={saving || aUploading}
                      onClick={handleSendAnswer}
                      className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      Javob yuborish
                    </button>
                  </div>
                  {answerErr && <p className="text-xs text-rose-600 dark:text-rose-400">{answerErr}</p>}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              Chap tomondan savolni tanlang yoki yangi savol bering.
            </div>
          )}
        </div>
      </div>

      {askOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">Yangi savol berish</h3>
              <button
                type="button"
                onClick={() => setAskOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              placeholder="Savol sarlavhasi"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white"
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              maxLength={3000}
              placeholder="Savolni aniq tushuntiring..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <input
              value={latex}
              onChange={(e) => setLatex(e.target.value)}
              maxLength={500}
              placeholder="LaTeX formula (ixtiyoriy)"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm font-mono text-slate-900 dark:text-white"
            />

            <div className="space-y-2">
              <input
                ref={qFileRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={(e) => handleImagePick(e, 'question')}
                className="hidden"
              />
              <button
                type="button"
                disabled={qUploading}
                onClick={() => qFileRef.current?.click()}
                className="w-full min-h-[44px] rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 hover:border-blue-500 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                {qUploading ? 'Rasm yuklanmoqda...' : 'Masala rasmini biriktirish (JPG/PNG/WebP, max 5 MB)'}
              </button>
              {qImage && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-2.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <img src={qImage.fileUrl} alt={qImage.fileName} className="w-12 h-12 rounded-lg object-cover shrink-0" />
                    <span className="truncate font-semibold text-blue-700 dark:text-blue-300">{qImage.fileName}</span>
                  </div>
                  <button type="button" onClick={() => setQImage(null)} className="text-slate-500 hover:text-rose-600 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={grade}
                onChange={(e) => setGrade(Number(e.target.value))}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((g) => (
                  <option key={g} value={g}>{g}-sinf</option>
                ))}
              </select>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value as MathTopic)}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
              >
                {(['Algebra', 'Geometriya', 'Mantiq', 'Trigonometriya', 'Ehtimollik'] as MathTopic[]).map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            {askErr && <p className="text-xs text-rose-600 dark:text-rose-400">{askErr}</p>}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setAskOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={saving || qUploading}
                onClick={handleAsk}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Yuborilmoqda...' : 'Savolni joylash'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
