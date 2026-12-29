import {
  Home,
  BookOpen,
  ClipboardCheck,
  Gamepad2,
  Trophy,
  Sun,
  Moon,
  Bell,
} from 'lucide-react';
import { NavTab, UserPrivate } from '../types';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: UserPrivate | null;
  darkMode: boolean;
  onToggleDark: () => void;
  unreadNotifs: number;
  onOpenNotifs: () => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Bosh sahifa', icon: Home },
  { id: 'lessons', label: 'Darslar', icon: BookOpen },
  { id: 'assignments', label: 'Vazifalar', icon: ClipboardCheck },
  { id: 'games', label: "O'yinlar", icon: Gamepad2 },
  { id: 'leaderboard', label: 'Reyting', icon: Trophy },
];

export function Navbar({
  activeTab,
  onSelectTab,
  user,
  darkMode,
  onToggleDark,
  unreadNotifs,
  onOpenNotifs,
  onOpenAuth,
  onOpenProfile,
}: NavbarProps) {
  return (
    <>
      {/* Top Bar: Clean 3-zone desktop contract, compact <= 56px on mobile */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hisob<span className="text-[#2563EB]">Lab</span>
          </button>

          {/* Zone 2: 5 concise single-line nav links on desktop */}
          <nav className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#2563EB] dark:text-blue-400'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[19px] h-[2px] bg-[#2563EB] dark:bg-blue-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary User Action (+ compact install/theme/notif controls) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? "Yorug' rejim" : "Qorong'i rejim"}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            {user && (
              <button
                type="button"
                onClick={onOpenNotifs}
                aria-label="Bildirishnomalar"
                className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadNotifs > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifs > 9 ? '9+' : unreadNotifs}
                  </span>
                )}
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={onOpenProfile}
                className="flex items-center gap-2 min-h-[40px] pl-1 pr-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Avatar name={user.displayName} src={user.photoURL} size="sm" />
                <span className="hidden lg:inline text-sm font-semibold text-slate-800 dark:text-slate-100 max-w-[110px] truncate">
                  {user.displayName.split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Kirish
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation (64px height, exact 5 requested tabs) */}
      <nav
        aria-label="Asosiy menyu"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors cursor-pointer ${
                  active
                    ? 'text-[#2563EB] dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
                <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                  {item.label === 'Bosh sahifa' ? 'Bosh' : item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
