import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Flame,
  Gamepad2,
  HelpCircle,
  Link2,
  MessageSquare,
  Radio,
  Shield,
  Trophy,
  Award,
  CheckCircle2,
} from 'lucide-react';
import {
  Assignment,
  DailyChallengeStatus,
  Lesson,
  NavTab,
  SecondaryView,
  UserPrivate,
  UserPublic,
  getNextTierInfo,
} from '../types';
import { IMAGES } from '../data/seedData';
import { Avatar } from './Avatar';

interface HomeViewProps {
  user: UserPrivate | null;
  isAdmin: boolean;
  dailyStatus: DailyChallengeStatus | null;
  lessons: Lesson[];
  completedLessonIds: Set<string>;
  assignments: Assignment[];
  teachers: UserPublic[];
  onNavigateTab: (tab: NavTab) => void;
  onOpenSecondary: (view: SecondaryView) => void;
  onSelectLesson: (lesson: Lesson) => void;
  onStartChatWithTeacher: (teacher: UserPublic) => void;
  onOpenAuth: () => void;
  onOpenDaily: () => void;
  onOpenGuide: () => void;
  onCopyTeacherInvite: () => void;
}

export function HomeView({
  user,
  isAdmin,
  dailyStatus,
  lessons,
  completedLessonIds,
  assignments,
  teachers,
  onNavigateTab,
  onOpenSecondary,
  onSelectLesson,
  onStartChatWithTeacher,
  onOpenAuth,
  onOpenDaily,
  onOpenGuide,
  onCopyTeacherInvite,
}: HomeViewProps) {
  const tierInfo = getNextTierInfo(user?.points || 0);
  const liveLessons = lessons.filter((l) => l.liveAt && l.liveLink);
  const completedCount = completedLessonIds.size;
  const totalLessons = lessons.length || 1;
  const lessonProgress = Math.round((completedCount / totalLessons) * 100);

  return (
    <div className="space-y-8 md:space-y-10 pb-8">
      {/* Hero Split */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 md:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#2563EB] dark:text-blue-400">
              {user ? `Xush kelibsiz, ${user.displayName}` : "O'zbek tilidagi zamonaviy matematika platformasi"}
            </p>
            <h1 className="font-display text-[clamp(2rem,4vw,3.15rem)] font-extrabold leading-[1.08] tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Matematikani o'yin kabi qiziqarli o'rganing
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              Video va LaTeX formulali darslar, muddatli vazifalar, ustoz bilan jonli chat, tezkor hisob va 1 ga 1 bellashuvlar bitta qulay joyda.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenDaily}
                className="min-h-[54px] px-7 rounded-2xl bg-[#2563EB] text-white text-base font-extrabold flex items-center gap-2.5 hover:bg-blue-700 active:scale-[0.98] transition-all cursor-pointer shadow-sm"
              >
                {dailyStatus?.completedToday ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-300" />
                ) : (
                  <Flame className="w-5 h-5 text-amber-300" />
                )}
                Bugungi topshiriq
                <ArrowRight className="w-5 h-5" />
              </button>

              {user?.role === 'teacher' && (
                <button
                  type="button"
                  onClick={onCopyTeacherInvite}
                  className="min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center gap-2 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Link2 className="w-4 h-4 text-[#2563EB]" />
                  Taklif havolasi
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {dailyStatus?.completedToday
                  ? `Bugungi masala bajarilgan · ${dailyStatus.dailyStreak} kun seriya`
                  : '5 daqiqalik kunlik masala — ball va seriya oling'}
              </span>
              <button
                type="button"
                onClick={onOpenGuide}
                className="text-[#2563EB] dark:text-blue-400 font-semibold hover:underline cursor-pointer"
              >
                3 qadamli yo'riqnoma
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="text-slate-700 dark:text-slate-200 font-semibold hover:underline cursor-pointer"
                >
                  1 daqiqada kirish
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 relative min-h-[240px]">
          <img
            src={IMAGES.hero}
            alt="HisobLab geometriya va algebra studiyasi"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex items-end p-5">
            <div className="text-white space-y-1">
              <p className="text-xs font-medium text-blue-200">
                1–11-sinf dasturi · LaTeX · Real-vaqt bellashuv
              </p>
              <p className="font-display text-lg font-bold">
                Har kuni 15 daqiqa — katta natija
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Progress / KPI Strip below hero */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Umumiy ball</span>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {user ? user.points : 0}
          </div>
          <div className="space-y-1">
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                style={{ width: `${tierInfo.progress}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tierInfo.next
                ? `${tierInfo.current} · ${tierInfo.remaining} ball → ${tierInfo.next}`
                : 'Eng yuqori Olmos daraja'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Ketma-ket kunlar</span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="font-display text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {user ? user.streak : 0} kun
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Har kuni bitta dars yoki o'yin
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Ko'rilgan darslar</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {completedCount}/{lessons.length}
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${lessonProgress}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Faol vazifalar</span>
            <ClipboardCheck className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="font-display text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {assignments.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('assignments')}
            className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
          >
            Vazifalarni ko'rish →
          </button>
        </div>
      </section>

      {/* Quick Secondary Sections */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onOpenSecondary('qa')}
          className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 text-left hover:border-blue-400 dark:hover:border-blue-500 transition-colors cursor-pointer group"
        >
          <HelpCircle className="w-6 h-6 text-[#2563EB] mb-3" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-[#2563EB] transition-colors">
            Savol-javob
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Savol bering va eng foydali javobni belgilang
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenSecondary('chat')}
          className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 text-left hover:border-emerald-400 dark:hover:border-emerald-500 transition-colors cursor-pointer group"
        >
          <MessageSquare className="w-6 h-6 text-emerald-600 mb-3" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">
            O'qituvchi bilan chat
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Shaxsiy raqamlarsiz, xavfsiz jonli yozishma
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('games')}
          className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 text-left hover:border-amber-400 dark:hover:border-amber-500 transition-colors cursor-pointer group"
        >
          <Award className="w-6 h-6 text-amber-500 mb-3" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-amber-600 transition-colors">
            1 ga 1 bellashuv
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real vaqtda tengdoshlaringiz bilan musobaqa
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenSecondary(isAdmin ? 'admin' : 'profile')}
          className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 text-left hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors cursor-pointer group"
        >
          {isAdmin ? (
            <Shield className="w-6 h-6 text-indigo-600 mb-3" />
          ) : (
            <BookOpen className="w-6 h-6 text-indigo-600 mb-3" />
          )}
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
            {isAdmin ? 'Admin paneli' : 'Profil va nishonlar'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAdmin
              ? "O'qituvchilarni tasdiqlash va shikoyatlar"
              : 'Rol, sinf va erishilgan yutuqlaringiz'}
          </p>
        </button>
      </section>

      {/* Upcoming Live Schedule & Featured Teachers */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Yaqinlashayotgan jonli darslar
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('lessons')}
              className="text-sm font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
            >
              Barchasi →
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 overflow-hidden">
            {liveLessons.slice(0, 3).map((lesson) => (
              <div
                key={lesson.id}
                className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Radio className="w-3.5 h-3.5 text-rose-500" />
                    <span className="font-semibold text-rose-600 dark:text-rose-400">{lesson.liveAt}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lesson.grade}-sinf</span>
                    <span aria-hidden="true">·</span>
                    <span>{lesson.topic}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectLesson(lesson)}
                    className="font-display text-base font-bold text-slate-900 dark:text-white hover:text-[#2563EB] text-left cursor-pointer"
                  >
                    {lesson.title}
                  </button>
                  <p className="text-xs text-slate-500 dark:text-slate-400">O'qituvchi: {lesson.teacherName}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectLesson(lesson)}
                    className="min-h-[40px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Ochish
                  </button>
                  {lesson.liveLink && /^https?:\/\//i.test(lesson.liveLink) && (
                    <a
                      href={lesson.liveLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] text-white text-sm font-semibold flex items-center hover:bg-blue-700"
                    >
                      Qo'shilish
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Tasdiqlangan o'qituvchilar
            </h2>
            <button
              type="button"
              onClick={() => onOpenSecondary('chat')}
              className="text-sm font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
            >
              Chat →
            </button>
          </div>
          <div className="space-y-3">
            {teachers.slice(0, 3).map((t) => (
              <div
                key={t.uid}
                className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-4"
              >
                <Avatar name={t.displayName} src={t.photoURL} size="lg" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                    {t.displayName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {t.specialty || 'Matematika o\'qituvchisi'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.tier} daraja · {t.helpfulAnswersCount || 0} foydali javob
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartChatWithTeacher(t)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50 shrink-0 cursor-pointer"
                >
                  Savol berish
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
