import { useState } from 'react';
import { Flag, X } from 'lucide-react';

import { ReportTargetType } from '../types';

interface ReportModalProps {
  open: boolean;
  targetName: string;
  targetType: ReportTargetType;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
}

const QUICK_REASONS = [
  "Noto'g'ri yoki chalg'ituvchi ma'lumot",
  'Shaxsiy telefon raqami yoki reklama',
  'Hurmatga zid muomala',
  'Boshqa sabab',
];

export function ReportModal({ open, targetName, targetType, onClose, onSubmit }: ReportModalProps) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const typeLabels: Record<ReportTargetType, string> = {
    teacher: "O'qituvchi profili",
    lesson: 'Dars',
    chat: 'Suhbat',
    question: 'Savol',
    comment: 'Izoh',
    answer: 'Javob',
  };

  async function handleSend() {
    if (reason.trim().length < 5) {
      setError('Iltimos, kamida 5 ta belgidan iborat sabab yozing.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSubmit(reason.trim());
      setReason('');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Shikoyat yuborilmadi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 animate-soft-pop">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Shikoyat yuborish</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {typeLabels[targetType]} · {targetName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Yopish"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 mb-4">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Tezkor sababni tanlang:</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_REASONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setReason(item === 'Boshqa sabab' ? '' : item)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {item}
              </button>
            ))}
          </div>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="Muammoni batafsil yozing. Admin jamoasi ko'rib chiqadi."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSend}
            className="flex-1 min-h-[44px] rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Yuborilmoqda...' : 'Yuborish'}
          </button>
        </div>
      </div>
    </div>
  );
}
