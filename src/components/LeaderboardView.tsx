import { useEffect, useMemo, useState } from 'react';
import { Award, Flame, Send, Trophy, Users } from 'lucide-react';
import { LeaderboardEntry, TierName, UserPrivate, WeeklyClassEntry } from '../types';
import { fetchWeeklyClasses } from '../lib/api';
import { buildTelegramShareUrl } from '../lib/share';
import { Avatar } from './Avatar';

interface LeaderboardViewProps {
  user: UserPrivate | null;
  entries: LeaderboardEntry[];
}

type BoardTab = 'overall' | 'weekly' | 'classes' | 'grade' | 'quick_calc' | 'equation' | 'logic' | 'duel';

const TIER_STYLES: Record<TierName, string> = {
  Bronza: 'text-amber-800 dark:text-amber-400',
  Kumush: 'text-slate-600 dark:text-slate-300',
  Oltin: 'text-amber-600 dark:text-amber-300',
  Olmos: 'text-[#2563EB] dark:text-blue-400',
};

export function LeaderboardView({ user, entries }: LeaderboardViewProps) {
  const [tab, setTab] = useState<BoardTab>('overall');
  const [gradeFilter, setGradeFilter] = useState<number>(user?.grade || 8);
  const [serverClasses, setServerClasses] = useState<WeeklyClassEntry[]>([]);

  useEffect(() => {
    fetchWeeklyClasses().then(setServerClasses).catch(() => {});
  }, [entries.length]);

  const classRankings: WeeklyClassEntry[] = useMemo(() => {
    if (serverClasses.length > 0) return serverClasses;
    const map = new Map<number, { weeklyPoints: number; totalPoints: number; membersCount: number; topName: string; topWeekly: number }>();
    for (const e of entries) {
      const g = Math.min(11, Math.max(5, e.grade || 8));
      const cur = map.get(g) || { weeklyPoints: 0, totalPoints: 0, membersCount: 0, topName: '', topWeekly: -1 };
      cur.weeklyPoints += e.weeklyPoints || 0;
      cur.totalPoints += e.points || 0;
      cur.membersCount += 1;
      if ((e.weeklyPoints || 0) > cur.topWeekly) {
        cur.topWeekly = e.weeklyPoints || 0;
        cur.topName = e.displayName;
      }
      map.set(g, cur);
    }
    return Array.from(map.entries())
      .map(([grade, c]) => ({
        grade,
        label: `${grade}-sinf`,
        weeklyPoints: c.weeklyPoints,
        totalPoints: c.totalPoints,
        membersCount: c.membersCount,
        topName: c.topName,
      }))
      .sort((a, b) => b.weeklyPoints - a.weeklyPoints);
  }, [serverClasses, entries]);

  const maxClassWeekly = Math.max(1, classRankings[0]?.weeklyPoints || 1);

  const tabs: { id: BoardTab; label: string }[] = [
    { id: 'overall', label: 'Umumiy' },
    { id: 'weekly', label: 'Haftalik' },
    { id: 'classes', label: 'Sinflar musobaqasi' },
    { id: 'grade', label: "Sinf bo'yicha" },
    { id: 'quick_calc', label: 'Tezkor hisob' },
    { id: 'equation', label: 'Tenglama' },
    { id: 'logic', label: 'Mantiq' },
    { id: 'duel', label: '1 ga 1' },
  ];

  function getScore(e: LeaderboardEntry): number {
    if (tab === 'weekly') return e.weeklyPoints;
    if (tab === 'quick_calc') return e.gameScores.quick_calc;
    if (tab === 'equation') return e.gameScores.equation;
    if (tab === 'logic') return e.gameScores.logic;
    if (tab === 'duel') return e.gameScores.duel;
    return e.points;
  }

  const ranked = entries
    .filter((e) => (tab === 'grade' ? e.grade === gradeFilter : true))
    .map((e) => ({ entry: e, score: getScore(e) }))
    .sort((a, b) => b.score - a.score);

  const top3 = ranked.slice(0, 3);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
            Reyting jadvali
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Darajalar: Bronza (0–499) · Kumush (500–1499) · Oltin (1500–3499) · Olmos (3500+)
          </p>
        </div>
        {user && (
          <a
            href={buildTelegramShareUrl(user.displayName, user.points, 'HisobLab reyting ballim')}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Send className="w-4 h-4" />
            Telegramda ulashish
          </a>
        )}
      </div>

      {/* Scrollable Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-[#2563EB] text-white'
                : 'bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'classes' ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#2563EB]" />
                Sinflar o'rtasida haftalik musobaqa
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">Haftalik ball bo'yicha</span>
            </div>

            {classRankings.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Hali natijalar mavjud emas.</p>
            ) : (
              <div className="space-y-3">
                {classRankings.map((c, idx) => {
                  const isMyClass = user?.grade === c.grade;
                  const pct = Math.max(4, Math.round((c.weeklyPoints / maxClassWeekly) * 100));
                  return (
                    <div
                      key={c.grade}
                      className={`rounded-2xl border p-4 space-y-2.5 ${
                        isMyClass
                          ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#2563EB]'
                          : idx === 0
                            ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                            : 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-display text-sm font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                              {c.label} {isMyClass ? '(Sinfingiz)' : ''}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {c.membersCount} o'quvchi · Lider: {c.topName}
                            </p>
                          </div>
                        </div>
                        <span className="font-display text-lg font-extrabold text-[#2563EB] dark:text-blue-400 tabular-nums shrink-0">
                          {c.weeklyPoints} ball
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            idx === 0 ? 'bg-amber-500' : 'bg-[#2563EB]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {tab === 'grade' && (
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer tabular-nums ${
                    gradeFilter === g
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {g}-sinf
                </button>
              ))}
            </div>
          )}

          {/* Top 3 Podium */}
          {top3.length > 0 && (
            <div className="grid sm:grid-cols-3 gap-4">
              {top3.map(({ entry, score }, idx) => (
                <div
                  key={entry.uid}
                  className={`rounded-2xl border p-5 text-center space-y-2.5 ${
                    idx === 0
                      ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                      : 'bg-white dark:bg-[#131C31] border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <Trophy className={`w-4 h-4 ${idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : 'text-amber-700'}`} />
                    {idx + 1}-o'rin
                  </div>
                  <Avatar name={entry.displayName} src={entry.photoURL} size="lg" className="mx-auto" />
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                      {entry.displayName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {entry.grade}-sinf · <span className={`font-bold ${TIER_STYLES[entry.tier]}`}>{entry.tier}</span>
                    </p>
                  </div>
                  <p className="font-display text-2xl font-extrabold text-[#2563EB] dark:text-blue-400 tabular-nums">
                    {score}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Full Table */}
          <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {ranked.map(({ entry, score }, idx) => {
                const isMe = user?.uid === entry.uid;
                return (
                  <div
                    key={entry.uid}
                    className={`px-4 md:px-6 py-4 flex items-center gap-4 ${
                      isMe ? 'bg-blue-50/60 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <span className="w-6 text-sm font-bold text-slate-500 dark:text-slate-400 tabular-nums text-center shrink-0">
                      {idx + 1}
                    </span>
                    <Avatar name={entry.displayName} src={entry.photoURL} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {entry.displayName} {isMe ? '(Siz)' : ''}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <span>{entry.grade}-sinf</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${TIER_STYLES[entry.tier]}`}>{entry.tier}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 tabular-nums">
                          <Flame className="w-3 h-3 text-orange-500" />
                          {entry.streak} kun
                        </span>
                      </p>
                    </div>
                    <span className="font-mono-nums text-base font-bold text-slate-900 dark:text-white shrink-0">
                      {score} ball
                    </span>
                  </div>
                );
              })}
              {ranked.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Bu toifada hali natijalar mavjud emas.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Tier Badges Legend */}
      <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-500" />
          Nishonlar qanday beriladi?
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
            <strong className="text-slate-900 dark:text-white block">Ilk qadam</strong>
            Birinchi darsni ko'rib tugatganingizda
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
            <strong className="text-slate-900 dark:text-white block">7 kunlik seriya</strong>
            Ketma-ket 7 kun faol bo'lganingizda
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
            <strong className="text-slate-900 dark:text-white block">Yordamchi ustoz</strong>
            Javobingiz eng foydali deb belgilanganda
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
            <strong className="text-slate-900 dark:text-white block">Bellashuv g'olibi</strong>
            1 ga 1 duelda g'alaba qozonganingizda
          </div>
        </div>
      </div>
    </div>
  );
}

