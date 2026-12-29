import { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { canInstallNative, canShowIOSGuide, isInstalled, promptInstall } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  if (isInstalled || (!canInstallNative && !canShowIOSGuide)) {
    return null;
  }

  async function handleClick() {
    if (canInstallNative) {
      await promptInstall();
    } else if (canShowIOSGuide) {
      setIosGuideOpen(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Ilovani o'rnatish"
        title="Telefonga ilova kabi o'rnatish"
        className="min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/80 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">O'rnatish</span>
      </button>

      {iosGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          onClick={() => setIosGuideOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                HisobLab ni o'rnatish
              </h3>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                aria-label="Yopish"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              iPhone yoki iPad da ilova kabi ochish uchun:
            </p>
            <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/50 text-[#2563EB] dark:text-blue-300 text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Safari pastidagi{' '}
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Share className="w-3.5 h-3.5" /> Ulashish
                  </span>{' '}
                  tugmasini bosing.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/50 text-[#2563EB] dark:text-blue-300 text-xs font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  <strong>"Bosh ekranga qo'shish"</strong> (Add to Home Screen) bandini tanlang.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/50 text-[#2563EB] dark:text-blue-300 text-xs font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>Yuqori o'ng burchakda <strong>"Qo'shish"</strong> ni bosing.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setIosGuideOpen(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs sm:text-sm font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap max-w-[calc(100vw-2rem)]"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span className="truncate">Oflayn rejim — keshlangan ma'lumotlar ko'rsatilmoqda</span>
    </div>
  );
}
