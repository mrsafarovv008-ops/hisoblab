import { BookOpen, Flame, Swords, X } from 'lucide-react';

interface QuickStartGuideModalProps {
  open: boolean;
  onClose: () => void;
  onStartDaily: () => void;
}

export function QuickStartGuideModal({ open, onClose, onStartDaily }: QuickStartGuideModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 space-y-5 animate-soft-pop">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              3 qadamda boshlang
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hammasi juda oddiy va telefonda ham qulay
            </p>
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

        <ol className="space-y-3">
          <li className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                1. Har kuni 5 daqiqa mashq
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Bosh sahifadagi «Bugungi topshiriq» tugmasini bosing — ball va ketma-ket kunlar oshadi.
              </p>
            </div>
          </li>

          <li className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                2. Dars ko'ring va savol bering
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Qisqa video darslarni ko'ring, tushunmasangiz AI yordamchi yoki o'qituvchidan so'rang.
              </p>
            </div>
          </li>

          <li className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                3. Do'stlar bilan bellashing
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                1 ga 1 havola yarating, natijangizni Telegramda ulashing va sinfingizni 1-o'ringa olib chiqing!
              </p>
            </div>
          </li>
        </ol>

        <button
          type="button"
          onClick={() => {
            onClose();
            onStartDaily();
          }}
          className="w-full min-h-[48px] rounded-xl bg-[#2563EB] text-white font-bold hover:bg-blue-700 cursor-pointer"
        >
          Bugungi topshiriqni boshlash
        </button>
      </div>
    </div>
  );
}
