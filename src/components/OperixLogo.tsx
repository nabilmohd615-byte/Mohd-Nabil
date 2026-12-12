import { useState } from 'react';

export const OPERIX_BANNER_SRC = '/assets/aistudio/Operix_Corporate_Logo_Reveal_bc97c3ca.png';

export function OperixSidebarBrand({ companyName }: { companyName: string }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#16324f] via-[#7f1d3a] to-[#0d9488] p-[1.5px] shadow-sm shrink-0">
        <div className="w-full h-full rounded-[10px] bg-white/95 flex items-center justify-center">
          <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" aria-hidden="true">
            <path
              d="M7.5 16c0-3.2 2.4-5.6 5.4-5.6 2.1 0 3.7 1.1 5.1 2.9l1.2 1.6c1.1 1.4 2.2 2.3 3.6 2.3 1.8 0 3.2-1.4 3.2-3.2s-1.4-3.2-3.2-3.2c-1.2 0-2.2.6-3 1.7"
              stroke="#16324f"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M24.5 16c0 3.2-2.4 5.6-5.4 5.6-2.1 0-3.7-1.1-5.1-2.9l-1.2-1.6c-1.1-1.4-2.2-2.3-3.6-2.3-1.8 0-3.2 1.4-3.2 3.2s1.4 3.2 3.2 3.2c1.2 0 2.2-.6 3-1.7"
              stroke="#0d9488"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
      <div className="min-w-0">
        <div className="font-display font-bold text-lg tracking-tight text-slate-900 leading-none truncate">
          Operix
        </div>
        <div className="text-[11px] font-medium text-teal-700 truncate mt-1">
          {companyName}
        </div>
      </div>
    </div>
  );
}

export function OperixTopRightLogo({
  onClick,
  companyName,
}: {
  onClick: () => void;
  companyName: string;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Operix Brand Home (${companyName})`}
      title={`Operix — ${companyName}`}
      className="group relative w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden bg-white border-2 border-white shadow-[0_2px_12px_rgba(22,50,79,0.2)] ring-1 ring-slate-200/80 hover:ring-teal-600/60 transition-all duration-200 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer"
    >
      {!imgError ? (
        <img
          src={OPERIX_BANNER_SRC}
          alt="Operix Corporate Logo"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover object-[50%_24%] origin-[50%_24%] scale-[2.4] transition-transform duration-300 group-hover:scale-[2.55]"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#16324f] to-[#0d9488] text-white font-display font-bold text-sm">
          AG
        </div>
      )}
    </button>
  );
}
