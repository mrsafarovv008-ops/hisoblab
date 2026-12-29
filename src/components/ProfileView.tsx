import { AlertTriangle, Award, Crown, Flame, Gift, HelpCircle, Link2, LogOut, MessageSquare, Send, Shield, Trophy } from 'lucide-react';
import { SecondaryView, UserAccessState, UserPrivate, getNextTierInfo } from '../types';
import { buildTeacherInviteUrl, buildTelegramShareUrl, copyToClipboard } from '../lib/share';
import { Avatar } from './Avatar';

interface ProfileViewProps {
  user: UserPrivate;
  access: UserAccessState | null;
  completedCount: number;
  onOpenSecondary: (view: SecondaryView) => void;
  onLogout: () => Promise<void>;
  onNotify?: (title: string, body?: string) => void;
}

export function ProfileView({ user, access, completedCount, onOpenSecondary, onLogout, onNotify }: ProfileViewProps) {
  const tierInfo = getNextTierInfo(user.points);
  const roleLabel =
    access?.isAdmin
      ? 'Administrator'
      : user.role === 'teacher'
        ? user.teacherApproved
          ? "Tasdiqlangan o'qituvchi"
          : "O'qituvchi (Admin tasdig'i kutilmoqda)"
        : "O'quvchi";

  const earnedBadges: string[] = [];
  if (completedCount >= 1) earnedBadges.push('Ilk qadam');
  if (completedCount >= 3) earnedBadges.push('Izlanuvchan');
  if (user.streak >= 7) earnedBadges.push('7 kunlik seriya');
  if (user.points >= 500) earnedBadges.push('Kumush daraja');
  if (user.points >= 1500) earnedBadges.push('Oltin daraja');
  if (user.points >= 3500) earnedBadges.push('Olmos daraja');

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-8">
      <div className="rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <Avatar name={user.displayName} src={user.photoURL} size="xl" />
          <div className="space-y-1 flex-1 min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white truncate">
              {user.displayName}
            </h1>
            <p className="text-sm font-semibold text-[#2563EB] dark:text-blue-400">{roleLabel}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user.role === 'student'
                ? `${user.grade}-sinf · ${user.email}`
                : user.role === 'teacher'
                  ? `${user.specialty || "Matematika o'qituvchisi"} · ${user.email}`
                  : user.email}
            </p>
          </div>
        </div>

        {/* Subscription / Free period status */}
        {access && (
          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
              access.hasActivePremium
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : access.freePeriodEnabled
                  ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {access.hasActivePremium ? (
                <Crown className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : access.freePeriodEnabled ? (
                <Gift className="w-5 h-5 text-[#2563EB] shrink-0" />
              ) : (
                <Crown className="w-5 h-5 text-slate-400 shrink-0" />
              )}
              <div>
                <p className="font-bold">
                  {access.hasActivePremium
                    ? `Premium faol: ${access.subscription?.planName || 'Premium'}`
                    : access.freePeriodEnabled
                      ? 'Tekin davr faol'
                      : 'Bepul tarif'}
                </p>
                <p className="opacity-85">
                  {access.hasActivePremium && access.subscription?.expiresAt
                    ? `Muddati: ${new Date(access.subscription.expiresAt).toLocaleDateString('uz-UZ')} gacha`
                    : access.freePeriodEnabled
                      ? access.freePeriodLabel
                      : "Qo'shimcha imkoniyatlar uchun Premium tarifni tanlang."}
                </p>
              </div>
            </div>
            {access.expiringSoonDays !== null && (
              <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300 shrink-0">
                <AlertTriangle className="w-4 h-4" />
                {access.expiringSoonDays <= 0 ? 'Bugun tugaydi' : `${access.expiringSoonDays} kun qoldi`}
              </span>
            )}
          </div>
        )}

        {user.role === 'teacher' && !user.teacherApproved && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            O'qituvchi arizangiz ko'rib chiqilmoqda. Admin tasdiqlaganidan so'ng dars va vazifa joylash hamda ishlarni baholash imkoniyati ochiladi.
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 p-4">
            <Trophy className="w-5 h-5 mx-auto text-amber-500 mb-1" />
            <p className="font-display text-2xl font-extrabold tabular-nums">{user.points}</p>
            <p className="text-xs text-slate-500">Ball</p>
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 p-4">
            <Flame className="w-5 h-5 mx-auto text-orange-500 mb-1" />
            <p className="font-display text-2xl font-extrabold tabular-nums">{user.streak}</p>
            <p className="text-xs text-slate-500">Kun seriyasi</p>
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 p-4">
            <Award className="w-5 h-5 mx-auto text-[#2563EB] mb-1" />
            <p className="font-display text-lg font-extrabold">{tierInfo.current}</p>
            <p className="text-xs text-slate-500">Daraja</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{tierInfo.current}</span>
            <span>{tierInfo.next ? `${tierInfo.remaining} ball → ${tierInfo.next}` : 'Maksimal daraja!'}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-[#2563EB] transition-all duration-300" style={{ width: `${tierInfo.progress}%` }} />
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Nishonlaringiz ({earnedBadges.length})
          </h2>
          {earnedBadges.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Birinchi darsni ko'ring yoki o'yin o'ynang — nishonlar shu yerda ochiladi.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {earnedBadges.map((b) => (
                <span
                  key={b}
                  className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-300"
                >
                  {b}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onOpenSecondary('qa')}
            className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            Savol-javob
          </button>
          <button
            type="button"
            onClick={() => onOpenSecondary('chat')}
            className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            Chatlarim
          </button>
          <a
            href={buildTelegramShareUrl(user.displayName, user.points, 'HisobLab natijam')}
            target="_blank"
            rel="noopener noreferrer"
            className="sm:col-span-2 min-h-[44px] rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-bold flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            Natijani Telegramda ulashish
          </a>
          {user.role === 'teacher' && (
            <button
              type="button"
              onClick={async () => {
                const ok = await copyToClipboard(buildTeacherInviteUrl(user.uid));
                onNotify?.(
                  ok ? 'Taklif havolasi nusxalandi!' : "Havolani nusxalab bo'lmadi",
                  ok ? "O'quvchilaringizga yuboring — ular to'g'ridan-to'g'ri profilga tushadi." : undefined,
                );
              }}
              className="sm:col-span-2 min-h-[44px] rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[#2563EB] dark:text-blue-300 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Link2 className="w-4 h-4" />
              O'quvchilarni taklif qilish havolasi
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenSecondary('premium')}
            className="sm:col-span-2 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            Premium va tariflar
          </button>
          {access?.isAdmin && (
            <button
              type="button"
              onClick={() => onOpenSecondary('admin')}
              className="sm:col-span-2 min-h-[44px] rounded-xl bg-indigo-600 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-indigo-700 cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              Admin panelini ochish
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="sm:col-span-2 min-h-[44px] rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Chiqish
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => onOpenSecondary('privacy')}
            className="hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline cursor-pointer"
          >
            Maxfiylik siyosati
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onOpenSecondary('terms')}
            className="hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline cursor-pointer"
          >
            Foydalanish shartlari
          </button>
        </div>
      </div>
    </div>
  );
}

