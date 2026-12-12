import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useErp();

  return (
    <div
      aria-live="polite"
      className="fixed bottom-[72px] lg:bottom-4 right-3 sm:right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-3 sm:px-0 no-print"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon =
            toast.tone === 'error'
              ? AlertCircle
              : toast.tone === 'info'
                ? Info
                : CheckCircle2;
          const colorClass =
            toast.tone === 'error'
              ? 'border-rose-200 bg-rose-50/95 text-rose-900'
              : toast.tone === 'info'
                ? 'border-indigo-200 bg-white/95 text-slate-900'
                : 'border-teal-200 bg-white/95 text-slate-900';
          const iconColor =
            toast.tone === 'error'
              ? 'text-rose-600'
              : toast.tone === 'info'
                ? 'text-indigo-600'
                : 'text-teal-600';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-lg ${colorClass}`}
            >
              <div className="flex items-center gap-2.5 text-sm font-medium min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
                <span className="truncate">{toast.title}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
