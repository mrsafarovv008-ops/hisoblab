import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  MessageSquare,
  Pencil,
  PlayCircle,
  Plus,
  Radio,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  Lesson,
  LessonComment,
  MathTopic,
  ReportTargetType,
  UserPrivate,
  UserPublic,
} from '../types';
import { MathFormula } from './MathFormula';
import { LessonPracticeSection } from './LessonPracticeSection';
import { SampleTestPanel } from './SampleTestPanel';
import { Avatar } from './Avatar';
import { IMAGES } from '../data/seedData';
import type { SampleGradeTest } from '../data/sampleGradesData';

interface LessonsViewProps {
  user: UserPrivate | null;
  lessons: Lesson[];
  completedLessonIds: Set<string>;
  selectedLesson: Lesson | null;
  comments: LessonComment[];
  teachers: UserPublic[];
  aiLocked?: boolean;
  sampleTests?: SampleGradeTest[];
  onAskAiForLesson?: (lesson: Lesson) => void;
  onSelectLesson: (lesson: Lesson | null) => void;
  onMarkComplete: (lesson: Lesson) => Promise<void>;
  onAddComment: (lessonId: string, body: string, parentId?: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onCreateLesson: (payload: Omit<Lesson, 'id' | 'teacherId' | 'teacherName' | 'createdAt'>) => Promise<void>;
  onUpdateLesson: (lessonId: string, payload: Omit<Lesson, 'id' | 'teacherId' | 'teacherName' | 'createdAt'>) => Promise<void>;
  onDeleteLesson: (lessonId: string) => Promise<void>;
  onStartChatWithTeacher: (teacher: UserPublic) => void;
  onReportTarget: (targetType: ReportTargetType, targetId: string, targetName: string) => void;
  onRequireAuth: () => void;
}

const TOPICS: ('Barchasi' | MathTopic)[] = ['Barchasi', 'Algebra', 'Geometriya', 'Mantiq', 'Trigonometriya', 'Ehtimollik'];
const GRADES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
]);

function safeEmbedUrl(raw?: string): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (!ALLOWED_YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase())) return '';

    let videoId = '';
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v') || '';
    } else if (
      parsed.pathname.startsWith('/embed/') ||
      parsed.pathname.startsWith('/shorts/') ||
      parsed.pathname.startsWith('/live/')
    ) {
      videoId = parsed.pathname.split('/').filter(Boolean)[1] || '';
    }

    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}`;
    }
    return '';
  } catch {
    return '';
  }
}

function isValidHttpUrlOrEmpty(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function LessonsView({
  user,
  lessons,
  completedLessonIds,
  selectedLesson,
  comments,
  teachers,
  aiLocked = false,
  sampleTests = [],
  onAskAiForLesson,
  onSelectLesson,
  onMarkComplete,
  onAddComment,
  onDeleteComment,
  onCreateLesson,
  onUpdateLesson,
  onDeleteLesson,
  onStartChatWithTeacher,
  onReportTarget,
  onRequireAuth,
}: LessonsViewProps) {
  const [gradeFilter, setGradeFilter] = useState<number>(0);
  const [topicFilter, setTopicFilter] = useState<'Barchasi' | MathTopic>('Barchasi');
  const [commentText, setCommentText] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [markingDone, setMarkingDone] = useState(false);

  // Create / Edit lesson modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formGrade, setFormGrade] = useState(8);
  const [formTopic, setFormTopic] = useState<MathTopic>('Algebra');
  const [formDuration, setFormDuration] = useState(15);
  const [formPoints, setFormPoints] = useState(50);
  const [formSummary, setFormSummary] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formLatex, setFormLatex] = useState('x^2 + y^2 = r^2');
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formLiveAt, setFormLiveAt] = useState('');
  const [formLiveLink, setFormLiveLink] = useState('');
  const [formErr, setFormErr] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  // Delete confirmation modal
  const [deletingLesson, setDeletingLesson] = useState<Lesson | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canCreate = Boolean(user && (user.role === 'admin' || (user.role === 'teacher' && user.teacherApproved)));

  function canManageLesson(lesson: Lesson): boolean {
    if (!user) return false;
    if (user.role === 'admin') return true;
    return user.role === 'teacher' && user.teacherApproved && user.uid === lesson.teacherId;
  }

  function openCreateModal() {
    setEditingLesson(null);
    setFormTitle('');
    setFormGrade(8);
    setFormTopic('Algebra');
    setFormDuration(15);
    setFormPoints(50);
    setFormSummary('');
    setFormContent('');
    setFormLatex('x^2 + y^2 = r^2');
    setFormVideoUrl('');
    setFormLiveAt('');
    setFormLiveLink('');
    setFormErr('');
    setFormOpen(true);
  }

  function openEditModal(lesson: Lesson) {
    setEditingLesson(lesson);
    setFormTitle(lesson.title);
    setFormGrade(lesson.grade);
    setFormTopic(lesson.topic);
    setFormDuration(lesson.durationMinutes);
    setFormPoints(lesson.pointsReward);
    setFormSummary(lesson.summary);
    setFormContent(lesson.content);
    setFormLatex(lesson.latexFormula || '');
    setFormVideoUrl(lesson.videoUrl || '');
    setFormLiveAt(lesson.liveAt || '');
    setFormLiveLink(lesson.liveLink || '');
    setFormErr('');
    setFormOpen(true);
  }

  async function handleFormSubmit() {
    const title = formTitle.trim();
    const summary = formSummary.trim();
    const content = formContent.trim();
    const rawVideo = formVideoUrl.trim();
    const rawLiveLink = formLiveLink.trim();

    if (title.length < 3 || summary.length < 5 || content.length < 5) {
      setFormErr("Sarlavha (kamida 3 ta belgi), qisqa tavsif va dars matnini (kamida 5 ta belgi) to'liq kiriting.");
      return;
    }
    if (!Number.isFinite(formDuration) || formDuration < 1 || formDuration > 300) {
      setFormErr("Davomiylik 1 dan 300 daqiqagacha bo'lishi kerak.");
      return;
    }
    if (!Number.isFinite(formPoints) || formPoints < 0 || formPoints > 500) {
      setFormErr("Ball mukofoti 0 dan 500 gacha bo'lishi kerak.");
      return;
    }

    let normalizedVideoUrl = '';
    if (rawVideo) {
      normalizedVideoUrl = safeEmbedUrl(rawVideo);
      if (!normalizedVideoUrl) {
        setFormErr("Iltimos, to'g'ri YouTube havolasini kiriting (masalan: https://youtu.be/... yoki https://www.youtube.com/watch?v=...).");
        return;
      }
    }

    if (!isValidHttpUrlOrEmpty(rawLiveLink)) {
      setFormErr("Jonli dars havolasi https:// bilan boshlanishi kerak.");
      return;
    }

    const payload: Omit<Lesson, 'id' | 'teacherId' | 'teacherName' | 'createdAt'> = {
      title: title.slice(0, 140),
      grade: formGrade,
      topic: formTopic,
      durationMinutes: Math.round(formDuration),
      pointsReward: Math.round(formPoints),
      summary: summary.slice(0, 400),
      content: content.slice(0, 10000),
      latexFormula: formLatex.trim().slice(0, 600),
      videoUrl: normalizedVideoUrl,
      coverImage:
        editingLesson?.coverImage && editingLesson.topic === formTopic
          ? editingLesson.coverImage
          : formTopic === 'Geometriya'
            ? IMAGES.geometry
            : formTopic === 'Mantiq'
              ? IMAGES.logic
              : IMAGES.algebra,
      liveAt: formLiveAt.trim().slice(0, 40),
      liveLink: rawLiveLink.slice(0, 500),
    };

    setSavingForm(true);
    setFormErr('');
    try {
      if (editingLesson) {
        await onUpdateLesson(editingLesson.id, payload);
      } else {
        await onCreateLesson(payload);
      }
      setFormOpen(false);
      setEditingLesson(null);
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : 'Dars saqlanmadi.');
    } finally {
      setSavingForm(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingLesson) return;
    setDeleting(true);
    try {
      await onDeleteLesson(deletingLesson.id);
      setDeletingLesson(null);
    } finally {
      setDeleting(false);
    }
  }

  const previewEmbed = safeEmbedUrl(formVideoUrl);

  function renderModals() {
    return (
      <>
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {editingLesson ? 'Darsni tahrirlash' : 'Yangi dars joylash'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingLesson(null);
                  }}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Dars sarlavhasi</label>
                  <input
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    maxLength={140}
                    placeholder="Masalan: Kvadrat tenglamalar"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sinf</label>
                  <select
                    value={formGrade}
                    onChange={(e) => setFormGrade(Number(e.target.value))}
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
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value as MathTopic)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                  >
                    {(['Algebra', 'Geometriya', 'Mantiq', 'Trigonometriya', 'Ehtimollik'] as MathTopic[]).map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Davomiyligi (daqiqa)</label>
                  <input
                    type="number"
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value))}
                    min={1}
                    max={300}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Ball mukofoti</label>
                  <input
                    type="number"
                    value={formPoints}
                    onChange={(e) => setFormPoints(Number(e.target.value))}
                    min={0}
                    max={500}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Qisqa tavsif</label>
                <input
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  maxLength={400}
                  placeholder="Dars haqida 1-2 jumlalik tavsif"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Dars matni va misollar</label>
                <textarea
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  rows={5}
                  maxLength={10000}
                  placeholder="Mavzu tushuntirishi, qoidalar va yechilgan misollar..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">LaTeX formula (jonli ko'rish)</label>
                <input
                  value={formLatex}
                  onChange={(e) => setFormLatex(e.target.value)}
                  maxLength={600}
                  placeholder="Masalan: a^2 + b^2 = c^2"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm font-mono text-slate-900 dark:text-white"
                />
                {formLatex.trim() && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 border border-slate-200 dark:border-slate-800">
                    <MathFormula formula={formLatex} />
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  YouTube video havolasi (ixtiyoriy, ilova ichida ochiladi)
                </label>
                <input
                  value={formVideoUrl}
                  onChange={(e) => setFormVideoUrl(e.target.value)}
                  maxLength={500}
                  placeholder="https://www.youtube.com/watch?v=... yoki https://youtu.be/..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white"
                />
                {formVideoUrl.trim() && !previewEmbed && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    YouTube havola formati noto'g'ri. `youtube.com/watch?v=...`, `youtu.be/...` yoki `youtube.com/embed/...` ishlating.
                  </p>
                )}
                {previewEmbed && (
                  <div className="aspect-video w-full max-w-sm rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950">
                    <iframe
                      src={previewEmbed}
                      title="YouTube video ko'rish"
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Jonli dars vaqti (ixtiyoriy)</label>
                  <input
                    value={formLiveAt}
                    onChange={(e) => setFormLiveAt(e.target.value)}
                    maxLength={40}
                    placeholder="Masalan: Ertaga, 18:00"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Meet/Zoom havolasi (ixtiyoriy)</label>
                  <input
                    value={formLiveLink}
                    onChange={(e) => setFormLiveLink(e.target.value)}
                    maxLength={500}
                    placeholder="https://meet.google.com/..."
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              {formErr && <p className="text-xs text-rose-600 dark:text-rose-400">{formErr}</p>}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingLesson(null);
                  }}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="button"
                  disabled={savingForm}
                  onClick={handleFormSubmit}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingForm ? 'Saqlanmoqda...' : editingLesson ? "O'zgarishlarni saqlash" : 'Darsni joylash'}
                </button>
              </div>
            </div>
          </div>
        )}

        {deletingLesson && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Darsni o'chirishni tasdiqlaysizmi?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                "{deletingLesson.title}" darsi butunlay o'chiriladi.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeletingLesson(null)}
                  className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="flex-1 min-h-[42px] rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                >
                  {deleting ? "O'chirilmoqda..." : "O'chirish"}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  const filtered = lessons.filter((l) => {
    if (gradeFilter !== 0 && l.grade !== gradeFilter) return false;
    if (topicFilter !== 'Barchasi' && l.topic !== topicFilter) return false;
    return true;
  });

  if (selectedLesson) {
    const isCompleted = completedLessonIds.has(selectedLesson.id);
    const lessonComments = comments.filter((c) => c.lessonId === selectedLesson.id);
    const canManage = canManageLesson(selectedLesson);
    const teacherProfile =
      teachers.find((t) => t.uid === selectedLesson.teacherId) || {
        uid: selectedLesson.teacherId,
        displayName: selectedLesson.teacherName,
        role: 'teacher' as const,
        teacherApproved: true,
        grade: selectedLesson.grade,
        specialty: `${selectedLesson.topic} o'qituvchisi`,
        points: 0,
        weeklyPoints: 0,
        streak: 0,
        tier: 'Olmos' as const,
      };
    const embedSrc = safeEmbedUrl(selectedLesson.videoUrl);

    async function handleSendComment() {
      if (!user) {
        onRequireAuth();
        return;
      }
      if (!commentText.trim()) return;
      setSubmittingComment(true);
      try {
        await onAddComment(selectedLesson!.id, commentText.trim());
        setCommentText('');
      } finally {
        setSubmittingComment(false);
      }
    }

    async function handleToggleComplete() {
      if (!user) {
        onRequireAuth();
        return;
      }
      setMarkingDone(true);
      try {
        await onMarkComplete(selectedLesson!);
      } finally {
        setMarkingDone(false);
      }
    }

    return (
      <div className="space-y-6 pb-8 animate-slide-up">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectLesson(null)}
            className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Barcha darslar
          </button>

          <div className="flex items-center gap-2">
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => openEditModal(selectedLesson)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Tahrirlash
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingLesson(selectedLesson)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#131C31] border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  O'chirish
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onReportTarget('lesson', selectedLesson.id, selectedLesson.title)}
              className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Shikoyat qilish
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Main Lesson Content */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 overflow-hidden">
              {embedSrc ? (
                <div className="aspect-video w-full bg-slate-950">
                  <iframe
                    src={embedSrc}
                    title={selectedLesson.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="aspect-[16/7] w-full relative overflow-hidden bg-slate-100 dark:bg-slate-900">
                  <img
                    src={selectedLesson.coverImage || IMAGES.algebra}
                    alt={selectedLesson.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 to-transparent flex items-end p-6">
                    <span className="text-xs font-semibold text-white/90 flex items-center gap-1.5">
                      <Video className="w-4 h-4" />
                      Matn va LaTeX formulali dars
                    </span>
                  </div>
                </div>
              )}

              <div className="p-6 md:p-8 space-y-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    {selectedLesson.isSample && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-bold">
                        Namuna
                      </span>
                    )}
                    <span>{selectedLesson.grade}-sinf</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedLesson.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedLesson.durationMinutes} daqiqa</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                      +{selectedLesson.pointsReward} ball
                    </span>
                  </div>
                  <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight">
                    {selectedLesson.title}
                  </h1>
                  <p className="text-sm md:text-base text-slate-600 dark:text-slate-300">
                    {selectedLesson.summary}
                  </p>
                </div>

                {selectedLesson.latexFormula && (
                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 space-y-2">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Asosiy formula</p>
                    <MathFormula formula={selectedLesson.latexFormula} className="text-lg md:text-xl" />
                  </div>
                )}

                <div className="prose prose-slate dark:prose-invert max-w-none whitespace-pre-line text-sm md:text-base leading-relaxed text-slate-700 dark:text-slate-200">
                  {selectedLesson.content}
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={isCompleted || markingDone}
                    onClick={handleToggleComplete}
                    className={`min-h-[48px] px-6 rounded-xl font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                      isCompleted
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                        : 'bg-[#2563EB] text-white hover:bg-blue-700'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {isCompleted
                      ? "Ko'rilgan deb belgilangan"
                      : markingDone
                        ? 'Saqlanmoqda...'
                        : `Ko'rilgan deb belgilash (+${selectedLesson.pointsReward} ball)`}
                  </button>

                  {onAskAiForLesson && (
                    <button
                      type="button"
                      disabled={aiLocked}
                      onClick={() => {
                        if (!user) {
                          onRequireAuth();
                          return;
                        }
                        onAskAiForLesson(selectedLesson);
                      }}
                      className="min-h-[48px] px-5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-sm font-bold hover:bg-indigo-100 dark:hover:bg-indigo-950/70 flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <HelpCircle className="w-5 h-5" />
                      Tushunmadim (AI yordam)
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 5-question Sample Test for this Grade (no group join needed) */}
            {sampleTests.some((t) => t.grade === selectedLesson.grade) && (
              <SampleTestPanel
                tests={sampleTests}
                initialGradeOnly={selectedLesson.grade}
              />
            )}

            {/* AI Practice Questions for this Lesson */}
            <LessonPracticeSection
              lesson={selectedLesson}
              user={user}
              lockedByAssessment={aiLocked}
              onRequireAuth={onRequireAuth}
            />

            {/* Lesson Comments & Replies */}
            <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Dars ostidagi izohlar ({lessonComments.length})
                </h2>
              </div>

              {user?.blocked ? (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
                  Hisobingiz admin tomonidan bloklangan. Izoh yoki javob yozish cheklangan.
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={1000}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendComment()}
                    placeholder={user ? 'Izoh yoki savolingizni yozing...' : 'Izoh yozish uchun tizimga kiring...'}
                    className="flex-1 min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    disabled={submittingComment}
                    onClick={handleSendComment}
                    className="min-h-[46px] px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    Yuborish
                  </button>
                </div>
              )}

              {lessonComments.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                  Hali izohlar yo'q. Birinchi bo'lib fikr bildiring.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {lessonComments
                    .filter((c) => !c.parentId)
                    .map((c) => {
                      const replies = lessonComments.filter((r) => r.parentId === c.id);
                      const canDeleteParent = user && (user.role === 'admin' || user.uid === c.authorId);

                      async function handleSendReply() {
                        if (!user) {
                          onRequireAuth();
                          return;
                        }
                        if (!replyText.trim() || user.blocked) return;
                        setSubmittingComment(true);
                        try {
                          await onAddComment(selectedLesson!.id, replyText.trim(), c.id);
                          setReplyText('');
                          setReplyingToId(null);
                        } finally {
                          setSubmittingComment(false);
                        }
                      }

                      return (
                        <div key={c.id} className="py-4 space-y-3">
                          <div className="flex items-start gap-3">
                            <Avatar name={c.authorName} size="sm" />
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-bold text-slate-900 dark:text-white">{c.authorName}</span>
                                {c.authorRole === 'teacher' && (
                                  <span className="font-semibold text-[#2563EB] dark:text-blue-400">O'qituvchi</span>
                                )}
                                {c.authorRole === 'admin' && (
                                  <span className="font-semibold text-amber-600 dark:text-amber-400">Admin</span>
                                )}
                              </div>
                              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{c.body}</p>
                              <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                                {!user?.blocked && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!user) {
                                        onRequireAuth();
                                        return;
                                      }
                                      setReplyingToId((prev) => (prev === c.id ? null : c.id));
                                      setReplyText('');
                                    }}
                                    className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                                  >
                                    Javob yozish
                                  </button>
                                )}
                                {user?.uid !== c.authorId && (
                                  <button
                                    type="button"
                                    onClick={() => onReportTarget('comment', c.id, `${c.authorName} izohi`)}
                                    className="font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                                  >
                                    <Flag className="w-3 h-3" />
                                    Shikoyat
                                  </button>
                                )}
                                {canDeleteParent && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteComment(c.id)}
                                    className="font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    O'chirish
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Nested Replies */}
                          {replies.length > 0 && (
                            <div className="pl-9 sm:pl-11 space-y-2.5">
                              {replies.map((r) => {
                                const canDeleteReply = user && (user.role === 'admin' || user.uid === r.authorId);
                                return (
                                  <div
                                    key={r.id}
                                    className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3 flex items-start gap-2.5"
                                  >
                                    <Avatar name={r.authorName} size="sm" />
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <span className="font-bold text-slate-900 dark:text-white">{r.authorName}</span>
                                        {r.authorRole === 'teacher' && (
                                          <span className="font-semibold text-[#2563EB] dark:text-blue-400">O'qituvchi</span>
                                        )}
                                        {r.authorRole === 'admin' && (
                                          <span className="font-semibold text-amber-600 dark:text-amber-400">Admin</span>
                                        )}
                                      </div>
                                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{r.body}</p>
                                      <div className="flex items-center gap-3 text-xs pt-0.5">
                                        {user?.uid !== r.authorId && (
                                          <button
                                            type="button"
                                            onClick={() => onReportTarget('comment', r.id, `${r.authorName} javobi`)}
                                            className="font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                                          >
                                            <Flag className="w-3 h-3" />
                                            Shikoyat
                                          </button>
                                        )}
                                        {canDeleteReply && (
                                          <button
                                            type="button"
                                            onClick={() => onDeleteComment(r.id)}
                                            className="font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                            O'chirish
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {replyingToId === c.id && (
                            <div className="pl-9 sm:pl-11 flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                maxLength={1000}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendReply()}
                                placeholder={`${c.authorName} ga javob yozing...`}
                                className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={submittingComment}
                                  onClick={handleSendReply}
                                  className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                                >
                                  Yuborish
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReplyingToId(null)}
                                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                  Yopish
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar: Live Link + Teacher Profile (NO Phone Numbers!) */}
          <div className="lg:col-span-4 space-y-5">
            {selectedLesson.liveAt && (
              <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 text-sm font-bold">
                  <Radio className="w-4 h-4" />
                  Jonli dars jadvali
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{selectedLesson.liveAt}</p>
                {selectedLesson.liveLink && /^https?:\/\//i.test(selectedLesson.liveLink) && (
                  <a
                    href={selectedLesson.liveLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] rounded-xl bg-rose-600 text-white text-sm font-semibold flex items-center justify-center hover:bg-rose-700 transition-colors"
                  >
                    Jonli darsga ulanish
                  </a>
                )}
              </div>
            )}

            <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Dars muallifi</p>
              <div className="flex items-center gap-3.5">
                <Avatar name={teacherProfile.displayName} src={teacherProfile.photoURL} size="lg" />
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
                    {teacherProfile.displayName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {teacherProfile.specialty || "Matematika o'qituvchisi"}
                  </p>
                </div>
              </div>
              {teacherProfile.bio && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{teacherProfile.bio}</p>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Xavfsizlik uchun shaxsiy telefon raqamlar ko'rsatilmaydi. Ilova ichidagi chatdan foydalaning.
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onStartChatWithTeacher(teacherProfile)}
                  className="w-full min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  O'qituvchiga savol yuborish
                </button>
                <button
                  type="button"
                  onClick={() => onReportTarget('teacher', teacherProfile.uid, teacherProfile.displayName)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Shikoyat qilish
                </button>
              </div>
            </div>
          </div>
        </div>

        {renderModals()}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
            Darslar kutubxonasi
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Sinf va mavzu bo'yicha video, matn va LaTeX formulali darslar
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Yangi dars qo'shish
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="space-y-3">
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
          {GRADES.map((g) => (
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

      {/* Lesson Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">Dars topilmadi</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">Boshqa sinf yoki mavzu filtrini tanlab ko'ring.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((lesson) => {
            const done = completedLessonIds.has(lesson.id);
            const hasVideo = Boolean(safeEmbedUrl(lesson.videoUrl));
            const canManage = canManageLesson(lesson);
            return (
              <div
                key={lesson.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectLesson(lesson)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectLesson(lesson);
                  }
                }}
                className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 overflow-hidden text-left flex flex-col hover:border-[#2563EB] dark:hover:border-blue-500 transition-colors cursor-pointer group"
              >
                <div className="aspect-[16/10] w-full bg-slate-100 dark:bg-slate-900 overflow-hidden relative">
                  <img
                    src={lesson.coverImage || IMAGES.algebra}
                    alt={lesson.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  {hasVideo && (
                    <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/75 text-white text-xs font-semibold flex items-center gap-1">
                      <PlayCircle className="w-3.5 h-3.5" />
                      Video dars
                    </div>
                  )}
                  {lesson.isSample && (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-amber-500 text-white text-xs font-bold shadow-sm">
                      Namuna
                    </div>
                  )}
                  {done && (
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Ko'rilgan
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{lesson.grade}-sinf</span>
                      <span aria-hidden="true">·</span>
                      <span>{lesson.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {lesson.durationMinutes} daq
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug group-hover:text-[#2563EB] transition-colors">
                      {lesson.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{lesson.summary}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="text-slate-600 dark:text-slate-300 font-medium truncate">{lesson.teacherName}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-[#2563EB] dark:text-blue-400 tabular-nums">
                        +{lesson.pointsReward} ball
                      </span>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            aria-label="Darsni tahrirlash"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(lesson);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Darsni o'chirish"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingLesson(lesson);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {renderModals()}
    </div>
  );
}
