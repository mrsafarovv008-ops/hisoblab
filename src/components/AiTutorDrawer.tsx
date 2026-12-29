import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Lightbulb,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AiLessonContext, AiTutorResponse, UserPrivate } from '../types';
import { askAiTutor, fetchAiQuota } from '../lib/api';
import { MathFormula } from './MathFormula';
import { RichMathText } from './RichMathText';

interface AiTutorEntry {
  id: string;
  question: string;
  imagePreview?: string;
  lessonTitle?: string;
  response: AiTutorResponse;
  showSteps: boolean;
}

interface AiTutorDrawerProps {
  open: boolean;
  user: UserPrivate | null;
  lockedByAssessment: boolean;
  lessonContext: AiLessonContext | null;
  autoAskToken?: number;
  onClearLessonContext: () => void;
  onClose: () => void;
  onRequireAuth: () => void;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function AiTutorDrawer({
  open,
  user,
  lockedByAssessment,
  lessonContext,
  autoAskToken,
  onClearLessonContext,
  onClose,
  onRequireAuth,
}: AiTutorDrawerProps) {
  const [question, setQuestion] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [entries, setEntries] = useState<AiTutorEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [quota, setQuota] = useState<{ remainingDaily: number; dailyLimit: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastAutoTokenRef = useRef<number | undefined>(undefined);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const loadQuota = useCallback(async () => {
    if (!user) return;
    try {
      const q = await fetchAiQuota();
      setQuota({ remainingDaily: q.remainingDaily, dailyLimit: q.dailyLimit });
    } catch {
      // ignore offline
    }
  }, [user]);

  useEffect(() => {
    if (open && user && !lockedByAssessment) {
      loadQuota();
    }
  }, [open, user, lockedByAssessment, loadQuota]);

  useEffect(() => {
    if (open && lockedByAssessment) {
      onClose();
    }
  }, [open, lockedByAssessment, onClose]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries.length, busy]);

  const sendQuestion = useCallback(
    async (textToSend: string, fileToSend: File | null, previewToSend: string | null, ctx: AiLessonContext | null) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      if (lockedByAssessment) {
        setError("Test yoki reytingli bellashuv paytida AI yordamchi o'chirilgan.");
        return;
      }
      if (user.blocked) {
        setError('Hisobingiz bloklangan. AI yordamchidan foydalanish cheklangan.');
        return;
      }
      const clean = textToSend.trim();
      if (!clean && !fileToSend) {
        setError('Iltimos, savol yozing yoki rasm yuklang.');
        return;
      }

      setBusy(true);
      setError('');
      try {
        const res = await askAiTutor({
          question: clean,
          imageFile: fileToSend,
          lessonContext: ctx,
        });
        setQuota({ remainingDaily: res.remainingDaily, dailyLimit: res.dailyLimit });
        setEntries((prev) => [
          ...prev,
          {
            id: `ai_turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            question: clean || "Yuklangan rasm bo'yicha yordam",
            imagePreview: previewToSend || undefined,
            lessonTitle: ctx?.title,
            response: res,
            showSteps: false,
          },
        ]);
        setQuestion('');
        setImageFile(null);
        setImagePreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } catch (err) {
        setError(err instanceof Error ? err.message : "AI yordamchi bilan bog'lanib bo'lmadi.");
      } finally {
        setBusy(false);
      }
    },
    [user, lockedByAssessment, onRequireAuth],
  );

  // Trigger automatic simple explanation when opened via lesson's "Tushunmadim" button
  useEffect(() => {
    if (
      open &&
      user &&
      !lockedByAssessment &&
      lessonContext &&
      autoAskToken &&
      autoAskToken !== lastAutoTokenRef.current
    ) {
      lastAutoTokenRef.current = autoAskToken;
      sendQuestion(
        `"${lessonContext.title}" darsini tushunmadim. Avval sodda yo'l-yo'riq va misol bilan tushuntirib bering.`,
        null,
        null,
        lessonContext,
      );
    }
  }, [open, user, lockedByAssessment, lessonContext, autoAskToken, sendQuestion]);

  if (!open || lockedByAssessment) return null;

  function handlePickImage(file: File | null) {
    setError('');
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError('Faqat JPG, PNG yoki WebP rasm yuklash mumkin.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Rasm hajmi 5 MB dan oshmasligi kerak.');
      return;
    }
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  }

  function toggleSteps(id: string) {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, showSteps: !e.showSteps } : e)));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendQuestion(question, imageFile, imagePreview, lessonContext);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white dark:bg-[#131C31] h-full border-l border-slate-200 dark:border-slate-800 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white truncate">
                AI matematika yordamchi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {quota
                  ? `Bugun qolgan savollar: ${quota.remainingDaily} / ${quota.dailyLimit}`
                  : "Avval yo'l-yo'riq, so'ralsa bosqichma-bosqich yechim"}
              </p>
            </div>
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

        {/* Lesson Context Bar */}
        {lessonContext && (
          <div className="px-5 py-2.5 bg-indigo-50 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-indigo-800 dark:text-indigo-300 truncate">
              <BookOpen className="w-4 h-4 shrink-0" />
              Dars: {lessonContext.title}
            </span>
            <button
              type="button"
              onClick={onClearLessonContext}
              className="text-indigo-600 dark:text-indigo-400 hover:underline shrink-0 cursor-pointer"
            >
              Olib tashlash
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!user && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-center space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-300">
                AI yordamchidan foydalanish uchun avval tizimga kiring.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="min-h-[42px] px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
              >
                Kirish
              </button>
            </div>
          )}

          {user && entries.length === 0 && !busy && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-5 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-bold text-slate-900 dark:text-white">
                Salom! Men sening matematika yordamchingman.
              </p>
              <p>
                Savolingni yoz yoki misol rasmini yukla. Men avval senga yo'l-yo'riq beraman, xohlasang bosqichma-bosqich yechimini ko'rsataman.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Eslatma: faqat matematika va o'qishga oid savollarga javob beraman. Javoblarni doim o'qituvchi bilan tekshiring.
              </p>
            </div>
          )}

          {entries.map((entry) => (
            <div key={entry.id} className="space-y-3">
              {/* Student Bubble */}
              <div className="ml-8 rounded-2xl rounded-tr-sm bg-[#2563EB] text-white p-3.5 space-y-2">
                {entry.lessonTitle && (
                  <p className="text-[11px] text-blue-100 font-semibold">Dars: {entry.lessonTitle}</p>
                )}
                {entry.imagePreview && (
                  <img
                    src={entry.imagePreview}
                    alt="Yuklangan masala rasmi"
                    className="max-h-40 rounded-xl border border-white/20 object-contain bg-white/10"
                  />
                )}
                <p className="text-sm whitespace-pre-line">{entry.question}</p>
              </div>

              {/* AI Response Card */}
              {!entry.response.isMathOrStudy ? (
                <div className="mr-4 rounded-2xl rounded-tl-sm bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 space-y-2 text-sm text-amber-900 dark:text-amber-200">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    Faqat matematika va o'qish uchun
                  </p>
                  <p>{entry.response.refusalMessage || entry.response.hint}</p>
                </div>
              ) : (
                <div className="mr-2 rounded-2xl rounded-tl-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4" />
                      Yo'l-yo'riq
                    </p>
                    <RichMathText
                      text={entry.response.hint}
                      className="text-sm text-slate-800 dark:text-slate-200"
                    />
                  </div>

                  {entry.response.keyFormula && (
                    <div className="rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700 p-3">
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        Kerakli formula
                      </p>
                      <MathFormula formula={entry.response.keyFormula} className="text-base md:text-lg" />
                    </div>
                  )}

                  {entry.response.steps.length > 0 && (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSteps(entry.id)}
                        className="w-full min-h-[40px] px-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-between cursor-pointer hover:bg-indigo-100/70 dark:hover:bg-indigo-950/50 transition-colors"
                      >
                        <span>
                          {entry.showSteps
                            ? 'Yechimni yashirish'
                            : "Bosqichma-bosqich yechimni ko'rsat"}
                        </span>
                        {entry.showSteps ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>

                      {entry.showSteps && (
                        <div className="space-y-2.5 pt-1">
                          {entry.response.steps.map((step, si) => (
                            <div
                              key={`${entry.id}_s_${si}`}
                              className="rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5"
                            >
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                {si + 1}-qadam: {step.title}
                              </p>
                              <RichMathText
                                text={step.explanation}
                                className="text-xs sm:text-sm text-slate-700 dark:text-slate-300"
                              />
                              {step.latex && (
                                <MathFormula formula={step.latex} className="text-sm md:text-base pt-1" />
                              )}
                            </div>
                          ))}

                          {entry.response.finalAnswer && (
                            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3">
                              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mb-1">
                                Yakuniy javob
                              </p>
                              <RichMathText
                                text={entry.response.finalAnswer}
                                className="text-sm font-bold text-emerald-900 dark:text-emerald-100"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 border-t border-slate-200/80 dark:border-slate-800 pt-2">
                    {entry.response.reminder || "Javobni o'qituvchi bilan tekshiring."}
                  </p>
                </div>
              )}
            </div>
          ))}

          {busy && (
            <div className="mr-8 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              O'ylab ko'ryapman...
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {/* Input Composer */}
        {user && (
          <form
            onSubmit={handleSubmit}
            className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 bg-white dark:bg-[#131C31]"
          >
            {imagePreview && (
              <div className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <img
                  src={imagePreview}
                  alt="Tanlangan rasm"
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                />
                <span className="text-xs text-slate-600 dark:text-slate-300 flex-1 truncate">
                  {imageFile?.name || 'Rasm'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="Rasmni olib tashlash"
                  className="min-h-[34px] min-w-[34px] rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handlePickImage(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                disabled={busy || Boolean(user.blocked)}
                onClick={() => fileInputRef.current?.click()}
                title="Rasm yuklash (5 MB gacha)"
                aria-label="Rasm yuklash"
                className="min-h-[46px] min-w-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-indigo-400 flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
              >
                <ImagePlus className="w-5 h-5" />
              </button>

              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                rows={1}
                maxLength={1200}
                disabled={busy || Boolean(user.blocked)}
                placeholder="Masalani yozing yoki rasm yuklang..."
                className="flex-1 min-h-[46px] max-h-28 resize-y rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={busy || Boolean(user.blocked)}
                aria-label="Yuborish"
                className="min-h-[46px] min-w-[46px] rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
              Javobni o'qituvchi bilan tekshiring
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
