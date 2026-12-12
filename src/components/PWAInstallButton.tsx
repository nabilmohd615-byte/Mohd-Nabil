import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
  onOpenApkSettings?: () => void;
}

export function PWAInstallButton({
  variant = 'header',
  onOpenApkSettings,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  if (variant === 'header' && !isInstallable && !isIOS && !isAndroid) {
    return null;
  }

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 min-h-[40px] rounded-xl bg-teal-50/90 hover:bg-teal-100/90 border border-teal-200/80 text-teal-900 text-xs font-semibold transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Smartphone className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="truncate">
              {isInstallable ? 'Install Android App' : 'Android App / APK'}
            </span>
          </span>
          <Download className="w-3.5 h-3.5 text-teal-700 shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="Install Operix App"
          title="Install Operix on Android / Device"
          className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Install App</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 no-print">
          <div
            onClick={() => setShowGuide(false)}
            className="fixed inset-0 bg-slate-900/45"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            className="relative z-10 w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 pb-safe"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="pwa-install-guide-title"
                  className="font-display font-bold text-base text-slate-900"
                >
                  {isIOS ? 'Install on iPhone / iPad' : 'Install on Android / Export APK'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Run Operix fullscreen offline like a native Android app
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
                <p>
                  1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                </p>
                <p>
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
                <p className="font-semibold text-slate-900">Option 1 — Instant Android Install (No APK Needed):</p>
                <p>
                  Open this link in <strong>Chrome on Android</strong>, tap the{' '}
                  <strong>⋮ Menu</strong> (top right), and choose{' '}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </p>
                <p className="font-semibold text-slate-900 pt-1">
                  Option 2 — Download Shareable .APK File:
                </p>
                <p>
                  Go to <strong>Settings → Android App &amp; APK Export</strong> to package your
                  published URL into a downloadable <code>.apk</code> file via PWABuilder.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              {onOpenApkSettings && !isIOS && (
                <button
                  type="button"
                  onClick={() => {
                    setShowGuide(false);
                    onOpenApkSettings();
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium"
                >
                  Open APK Export Guide
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
