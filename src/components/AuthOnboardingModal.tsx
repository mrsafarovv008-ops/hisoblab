import { useEffect, useState } from 'react';
import { GraduationCap, BookOpen, X, LogIn, LogOut } from 'lucide-react';
import { UserRole } from '../types';

interface AuthOnboardingModalProps {
  open: boolean;
  mode: 'login' | 'onboarding';
  defaultName?: string;
  email?: string;
  onClose: () => void;
  onGoogleLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onCompleteProfile: (data: {
    displayName: string;
    role: Exclude<UserRole, 'admin'>;
    grade: number;
    specialty?: string;
    bio?: string;
  }) => Promise<void>;
  onOpenLegal?: (view: 'privacy' | 'terms') => void;
}

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export function AuthOnboardingModal({
  open,
  mode,
  defaultName = '',
  email = '',
  onClose,
  onGoogleLogin,
  onLogout,
  onCompleteProfile,
  onOpenLegal,
}: AuthOnboardingModalProps) {
  const [displayName, setDisplayName] = useState(defaultName);
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('student');
  const [grade, setGrade] = useState<number>(8);
  const [specialty, setSpecialty] = useState('Algebra va Geometriya');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      setLoading(false);
      if (mode === 'onboarding' && defaultName) {
        setDisplayName((prev) => (prev.trim() ? prev : defaultName));
      }
    }
  }, [open, mode, defaultName]);

  if (!open) return null;

  async function handleLogin() {
    setLoading(true);
    setError('');
    try {
      await onGoogleLogin();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kirishda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfile() {
    if (displayName.trim().length < 2) {
      setError('Ismingiz kamida 2 ta harfdan iborat bo\'lsin.');
      return;
    }
    if (role === 'teacher' && specialty.trim().length < 2) {
      setError('Iltimos, mutaxassisligingizni kiriting.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onCompleteProfile({
        displayName: displayName.trim(),
        role,
        grade,
        specialty: role === 'teacher' ? specialty.trim() : undefined,
        bio: bio.trim(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Profilni saqlashda xatolik.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 animate-soft-pop">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {mode === 'login' ? '1 daqiqada HisobLab ga kiring' : 'Profilni yakunlash'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {mode === 'login'
                ? "Google orqali bir bosishda kiring — dars, o'yin va bellashuvlar ochiladi."
                : `${email} · Ism, rol va sinfni tanlang`}
            </p>
          </div>
          {mode === 'login' && (
            <button
              onClick={onClose}
              aria-label="Yopish"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {mode === 'login' ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">Bir marta bosib boshlang:</p>
              <p>• O'quvchi sifatida ball, daraja va nishonlar to'plang</p>
              <p>• O'qituvchi sifatida ariza topshiring (Admin tasdiqlaydi)</p>
              <p>• Barcha natijalar bulutda xavfsiz saqlanadi</p>
            </div>
            {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
            <button
              type="button"
              disabled={loading}
              onClick={handleLogin}
              className="w-full min-h-[48px] rounded-xl bg-[#2563EB] text-white font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="w-5 h-5" />
              {loading ? 'Kirilmoqda...' : 'Google orqali kirish'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Ism va familiyangiz
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                placeholder="Masalan: Jasur Karimov"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Rolingizni tanlang
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('student')}
                  className={`min-h-[68px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    role === 'student'
                      ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <GraduationCap className="w-5 h-5 text-[#2563EB] mb-1" />
                  <div className="text-sm font-bold">O'quvchi</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('teacher')}
                  className={`min-h-[68px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    role === 'teacher'
                      ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <BookOpen className="w-5 h-5 text-amber-600 mb-1" />
                  <div className="text-sm font-bold">O'qituvchi</div>
                </button>
              </div>
              {role === 'teacher' && (
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-2">
                  O'qituvchi roli Admin tasdiqlaganidan keyin dars va vazifa joylash imkonini beradi.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {role === 'student' ? 'Sinfingiz' : 'Asosiy sinf yo\'nalishi'}
              </label>
              <div className="flex flex-wrap gap-2">
                {GRADES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGrade(g)}
                    className={`min-w-[44px] min-h-[40px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer tabular-nums ${
                      grade === g
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {role === 'teacher' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Mutaxassislik
                </label>
                <input
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  maxLength={120}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Qisqa ma'lumot (ixtiyoriy, telefon raqam yozmang)
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder="Qaysi mavzularga qiziqasiz?"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

            <button
              type="button"
              disabled={loading}
              onClick={handleSaveProfile}
              className="w-full min-h-[48px] rounded-xl bg-[#2563EB] text-white font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Saqlanmoqda...' : 'Platformaga kirish'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                try {
                  await onLogout();
                  setDisplayName('');
                  setBio('');
                  setError('');
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Boshqa hisob bilan kirish
            </button>
          </div>
        )}

        {onOpenLegal && (
          <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
            Davom etish orqali{' '}
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="text-[#2563EB] dark:text-blue-400 font-semibold hover:underline cursor-pointer"
            >
              Maxfiylik siyosati
            </button>{' '}
            va{' '}
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="text-[#2563EB] dark:text-blue-400 font-semibold hover:underline cursor-pointer"
            >
              Foydalanish shartlari
            </button>
            ga rozilik bildirasiz.
          </p>
        )}
      </div>
    </div>
  );
}
