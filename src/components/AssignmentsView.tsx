import { useState, useRef } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import { Assignment, MathTopic, Submission, UserPrivate } from '../types';
import { MathFormula } from './MathFormula';
import { uploadFile } from '../lib/api';

interface AssignmentsViewProps {
  user: UserPrivate | null;
  assignments: Assignment[];
  submissions: Submission[];
  onSubmitAssignment: (payload: {
    assignmentId: string;
    textAnswer: string;
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
  }) => Promise<void>;
  onCreateAssignment: (payload: Omit<Assignment, 'id' | 'teacherId' | 'teacherName' | 'createdAt'>) => Promise<void>;
  onGradeSubmission: (submission: Submission, score: number, feedback: string) => Promise<void>;
  onRequireAuth: () => void;
}

type StatusFilter = 'all' | 'pending' | 'submitted' | 'graded';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export function AssignmentsView({
  user,
  assignments,
  submissions,
  onSubmitAssignment,
  onCreateAssignment,
  onGradeSubmission,
  onRequireAuth,
}: AssignmentsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<number>(0);
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [textAnswer, setTextAnswer] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{ fileUrl: string; fileName: string; fileType: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Teacher grading
  const [gradingTarget, setGradingTarget] = useState<{ submission: Submission; assignment: Assignment } | null>(null);
  const [gradeScore, setGradeScore] = useState(0);
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [gradeErr, setGradeErr] = useState('');
  const [grading, setGrading] = useState(false);

  // Create assignment modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newLatex, setNewLatex] = useState('');
  const [newGrade, setNewGrade] = useState(8);
  const [newTopic, setNewTopic] = useState<MathTopic>('Algebra');
  const [newDue, setNewDue] = useState('2027-01-15');
  const [newMaxPoints, setNewMaxPoints] = useState(100);
  const [createErr, setCreateErr] = useState('');
  const [creating, setCreating] = useState(false);

  const canManage = Boolean(user && (user.role === 'admin' || (user.role === 'teacher' && user.teacherApproved)));

  function getMySubmission(assignmentId: string): Submission | undefined {
    if (!user) return undefined;
    return submissions.find((s) => s.assignmentId === assignmentId && s.studentId === user.uid);
  }

  function getStatus(assignmentId: string): 'pending' | 'submitted' | 'graded' {
    const sub = getMySubmission(assignmentId);
    if (!sub) return 'pending';
    return sub.status === 'graded' ? 'graded' : 'submitted';
  }

  const filtered = assignments.filter((a) => {
    if (gradeFilter !== 0 && a.grade !== gradeFilter) return false;
    if (statusFilter === 'all') return true;
    return getStatus(a.id) === statusFilter;
  });

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!ALLOWED_MIME.has(file.type)) {
      setSubmitErr('Faqat JPG, PNG, WebP rasmlar yoki PDF fayl yuklash mumkin.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSubmitErr('Fayl hajmi 5 MB dan oshmasligi kerak.');
      return;
    }
    setUploading(true);
    setSubmitErr('');
    try {
      const result = await uploadFile(file);
      setUploadedFile(result);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : 'Fayl yuklanmadi.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSendSubmission() {
    if (!user || !activeAssignment) {
      onRequireAuth();
      return;
    }
    if (!textAnswer.trim() && !uploadedFile) {
      setSubmitErr('Matnli javob yozing yoki rasm/PDF fayl yuklang.');
      return;
    }
    setSubmitting(true);
    setSubmitErr('');
    try {
      await onSubmitAssignment({
        assignmentId: activeAssignment.id,
        textAnswer: textAnswer.trim(),
        fileUrl: uploadedFile?.fileUrl,
        fileName: uploadedFile?.fileName,
        fileType: uploadedFile?.fileType,
      });
      setActiveAssignment(null);
      setTextAnswer('');
      setUploadedFile(null);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : 'Topshirishda xatolik.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveGrade() {
    if (!gradingTarget) return;
    const maxPts = gradingTarget.assignment.maxPoints;
    if (!Number.isFinite(gradeScore) || gradeScore < 0 || gradeScore > maxPts) {
      setGradeErr(`Ball 0 dan ${maxPts} gacha bo'lishi kerak.`);
      return;
    }
    setGrading(true);
    setGradeErr('');
    try {
      await onGradeSubmission(gradingTarget.submission, Math.round(gradeScore), gradeFeedback.trim());
      setGradingTarget(null);
      setGradeFeedback('');
    } catch (err) {
      setGradeErr(err instanceof Error ? err.message : 'Bahoni saqlashda xatolik.');
    } finally {
      setGrading(false);
    }
  }

  async function handleCreateSubmit() {
    const title = newTitle.trim();
    const desc = newDesc.trim();
    if (title.length < 3 || desc.length < 5) {
      setCreateErr("Sarlavha (kamida 3 ta belgi) va shart matnini (kamida 5 ta belgi) kiriting.");
      return;
    }
    if (!newDue) {
      setCreateErr('Topshirish muddatini tanlang.');
      return;
    }
    if (!Number.isFinite(newMaxPoints) || newMaxPoints < 1 || newMaxPoints > 500) {
      setCreateErr("Maksimal ball 1 dan 500 gacha bo'lishi kerak.");
      return;
    }
    setCreating(true);
    setCreateErr('');
    try {
      await onCreateAssignment({
        title: title.slice(0, 140),
        description: desc.slice(0, 3000),
        latexFormula: newLatex.trim().slice(0, 600),
        grade: newGrade,
        topic: newTopic,
        dueDate: newDue,
        maxPoints: Math.round(newMaxPoints),
      });
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewLatex('');
      setNewMaxPoints(100);
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : 'Vazifa saqlanmadi.');
    } finally {
      setCreating(false);
    }
  }

  const tabs: { id: StatusFilter; label: string }[] = [
    { id: 'all', label: 'Barchasi' },
    { id: 'pending', label: 'Topshirilmagan' },
    { id: 'submitted', label: 'Tekshirilmoqda' },
    { id: 'graded', label: 'Baholangan' },
  ];

  const activeSub = activeAssignment ? getMySubmission(activeAssignment.id) : undefined;
  const activeIsGraded = activeSub?.status === 'graded';

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
            Vazifalar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Matn, rasm (JPG/PNG/WebP) yoki PDF yuklang (5 MB gacha) va o'qituvchi bahosini oling
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setCreateErr('');
              setCreateOpen(true);
            }}
            className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Vazifa berish
          </button>
        )}
      </div>

      {/* Status Filter Tabs & Grade Filter */}
      <div className="space-y-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto max-w-full w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {user?.grade && (
            <button
              type="button"
              onClick={() => setGradeFilter(user.grade)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                gradeFilter === user.grade
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100'
              }`}
            >
              Mening sinfim ({user.grade}-sinf)
            </button>
          )}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                gradeFilter === g
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {g === 0 ? 'Barcha sinflar' : `${g}-sinf`}
            </button>
          ))}
        </div>
      </div>

      {/* Assignments List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Bu holatda vazifa topilmadi
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Boshqa bo'limni tanlab ko'ring.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map((a) => {
            const sub = getMySubmission(a.id);
            const status = getStatus(a.id);
            const allSubs = canManage ? submissions.filter((s) => s.assignmentId === a.id) : [];

            return (
              <div
                key={a.id}
                className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 md:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 inline-flex flex-wrap items-center gap-1.5">
                      {a.isSample && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-bold">
                          Namuna
                        </span>
                      )}
                      <span>{a.grade}-sinf · {a.topic} · {a.maxPoints} ball</span>
                    </span>
                    {status === 'graded' ? (
                      <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Baholangan
                      </span>
                    ) : status === 'submitted' ? (
                      <span className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Tekshirilmoqda
                      </span>
                    ) : (
                      <span className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Topshirilmagan
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{a.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{a.description}</p>

                  {a.latexFormula && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
                      <MathFormula formula={a.latexFormula} className="text-sm" />
                    </div>
                  )}

                  {sub?.status === 'graded' && (
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 space-y-1">
                      <div className="text-sm font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
                        Baho: {sub.score} / {a.maxPoints} ball
                      </div>
                      {sub.feedback && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-200">{sub.feedback}</p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5" />
                      Muddat: {a.dueDate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{a.teacherName}</span>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        onRequireAuth();
                        return;
                      }
                      setSubmitErr('');
                      setActiveAssignment(a);
                      setTextAnswer(sub?.textAnswer || '');
                      setUploadedFile(
                        sub?.fileUrl
                          ? { fileUrl: sub.fileUrl, fileName: sub.fileName || 'fayl', fileType: sub.fileType || '' }
                          : null,
                      );
                    }}
                    className={`w-full min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      sub?.status === 'graded'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
                        : 'bg-[#2563EB] text-white hover:bg-blue-700'
                    }`}
                  >
                    {sub?.status === 'submitted'
                      ? 'Yechimni yangilash'
                      : sub?.status === 'graded'
                        ? "Natijani ko'rish"
                        : 'Vazifani topshirish'}
                  </button>

                  {canManage && allSubs.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Topshirilgan ishlar ({allSubs.length}):
                      </p>
                      {allSubs.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 dark:text-white">{s.studentName}</span>
                            <span className="text-slate-500 ml-2 tabular-nums">
                              {s.status === 'graded' ? `${s.score}/${a.maxPoints}` : 'Tekshirilmoqda'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setGradeErr('');
                              setGradingTarget({ submission: s, assignment: a });
                              setGradeScore(s.score ?? Math.round(a.maxPoints * 0.8));
                              setGradeFeedback(s.feedback || '');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-semibold hover:bg-amber-600 cursor-pointer shrink-0"
                          >
                            {s.status === 'graded' ? 'Tahrirlash' : 'Baholash'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Student Submission / Result Modal */}
      {activeAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-soft-pop">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activeAssignment.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  Maksimal ball: {activeAssignment.maxPoints} · Muddat: {activeAssignment.dueDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAssignment(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeIsGraded && activeSub && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 space-y-1">
                <div className="text-sm font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
                  O'qituvchi bahosi: {activeSub.score} / {activeAssignment.maxPoints} ball
                </div>
                {activeSub.feedback && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-200">{activeSub.feedback}</p>
                )}
              </div>
            )}

            {activeIsGraded ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Yuborilgan javobingiz</p>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line">
                    {activeSub?.textAnswer || 'Matn kiritilmagan.'}
                  </div>
                </div>
                {activeSub?.fileUrl && (
                  <div className="space-y-2">
                    {activeSub.fileType?.startsWith('image/') && (
                      <img
                        src={activeSub.fileUrl}
                        alt={activeSub.fileName || 'Yuklangan rasm'}
                        className="max-h-56 rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-slate-50 dark:bg-slate-900"
                      />
                    )}
                    <a
                      href={activeSub.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                    >
                      <FileText className="w-4 h-4" />
                      {activeSub.fileName || 'Yuklangan faylni ochish'}
                    </a>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setActiveAssignment(null)}
                  className="w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold cursor-pointer"
                >
                  Yopish
                </button>
              </div>
            ) : (
              <>
                <textarea
                  value={textAnswer}
                  onChange={(e) => setTextAnswer(e.target.value)}
                  rows={5}
                  maxLength={4000}
                  placeholder="Yechim qadamlarini shu yerga yozing..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />

                <div className="space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[46px] rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 hover:border-blue-500 cursor-pointer disabled:opacity-60"
                  >
                    <Upload className="w-4 h-4" />
                    {uploading ? 'Yuklanmoqda...' : 'Rasm (JPG/PNG/WebP) yoki PDF yuklash (max 5 MB)'}
                  </button>

                  {uploadedFile && (
                    <div className="space-y-2">
                      {uploadedFile.fileType.startsWith('image/') && (
                        <img
                          src={uploadedFile.fileUrl}
                          alt={uploadedFile.fileName}
                          className="max-h-40 rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-slate-50 dark:bg-slate-900"
                        />
                      )}
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 px-3.5 py-2 text-xs">
                        <a
                          href={uploadedFile.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 font-semibold text-[#2563EB] dark:text-blue-300 truncate hover:underline"
                        >
                          <FileText className="w-4 h-4 shrink-0" />
                          {uploadedFile.fileName}
                        </a>
                        <button
                          type="button"
                          aria-label="Faylni olib tashlash"
                          onClick={() => setUploadedFile(null)}
                          className="text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {submitErr && <p className="text-xs text-rose-600 dark:text-rose-400">{submitErr}</p>}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveAssignment(null)}
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="button"
                    disabled={submitting || uploading}
                    onClick={handleSendSubmission}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Topshirilmoqda...' : 'Topshirish'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Teacher Grading Modal */}
      {gradingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Baholash: {gradingTarget.submission.studentName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {gradingTarget.assignment.title}
              </p>
            </div>
            {gradingTarget.submission.textAnswer && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line max-h-40 overflow-y-auto">
                {gradingTarget.submission.textAnswer}
              </div>
            )}
            {gradingTarget.submission.fileUrl && (
              <div className="space-y-2">
                {gradingTarget.submission.fileType?.startsWith('image/') && (
                  <img
                    src={gradingTarget.submission.fileUrl}
                    alt={gradingTarget.submission.fileName || 'Yuklangan rasm'}
                    className="max-h-48 rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-slate-50 dark:bg-slate-900"
                  />
                )}
                <a
                  href={gradingTarget.submission.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                >
                  <FileText className="w-4 h-4" />
                  Yuklangan faylni ochish ({gradingTarget.submission.fileName || 'fayl'})
                </a>
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                Ball (0 – {gradingTarget.assignment.maxPoints})
              </label>
              <input
                type="number"
                min={0}
                max={gradingTarget.assignment.maxPoints}
                value={gradeScore}
                onChange={(e) => setGradeScore(Number(e.target.value))}
                className="w-full mt-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">O'qituvchi izohi</label>
              <textarea
                rows={3}
                maxLength={1500}
                value={gradeFeedback}
                onChange={(e) => setGradeFeedback(e.target.value)}
                placeholder="Ajoyib ish! Yana shunday davom eting..."
                className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            {gradeErr && <p className="text-xs text-rose-600 dark:text-rose-400">{gradeErr}</p>}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setGradingTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Yopish
              </button>
              <button
                type="button"
                disabled={grading}
                onClick={handleSaveGrade}
                className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {grading ? 'Saqlanmoqda...' : 'Bahoni saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Teacher Create Assignment Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">Yangi vazifa berish</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Vazifa sarlavhasi</label>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                maxLength={140}
                placeholder="Masalan: Kvadrat tenglamalar amaliyoti"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Shart va ko'rsatmalar</label>
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                rows={3}
                maxLength={3000}
                placeholder="O'quvchilar nima qilishlari kerakligini yozing..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">LaTeX formula (ixtiyoriy)</label>
              <input
                value={newLatex}
                onChange={(e) => setNewLatex(e.target.value)}
                maxLength={600}
                placeholder="x^2 - 5x + 6 = 0"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sinf</label>
                <select
                  value={newGrade}
                  onChange={(e) => setNewGrade(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((g) => (
                    <option key={g} value={g}>{g}-sinf</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Mavzu</label>
                <select
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value as MathTopic)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                >
                  {(['Algebra', 'Geometriya', 'Mantiq', 'Trigonometriya', 'Ehtimollik'] as MathTopic[]).map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Topshirish muddati</label>
                <input
                  type="date"
                  value={newDue}
                  onChange={(e) => setNewDue(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Maksimal ball</label>
                <input
                  type="number"
                  value={newMaxPoints}
                  onChange={(e) => setNewMaxPoints(Number(e.target.value))}
                  min={1}
                  max={500}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>
            {createErr && <p className="text-xs text-rose-600 dark:text-rose-400">{createErr}</p>}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={creating}
                onClick={handleCreateSubmit}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {creating ? 'Saqlanmoqda...' : 'Joylashtirish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
