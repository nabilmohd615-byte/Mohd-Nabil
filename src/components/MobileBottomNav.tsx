import { Factory, LayoutDashboard, Menu, Package, Truck } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { NavSection } from '../types/erp';

interface BottomTab {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const PRIMARY_TABS: BottomTab[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'products', label: 'Catalog', icon: Package },
  { id: 'production', label: 'Molding', icon: Factory },
  { id: 'accounting', label: 'Dispatch', icon: Truck },
];

export function MobileBottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  const { activeSection, setActiveSection, kpis } = useErp();

  const isMoreActive =
    activeSection === 'inventory' ||
    activeSection === 'parties' ||
    activeSection === 'reports' ||
    activeSection === 'settings' ||
    activeSection === 'xlsx-vault';

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 glass-header border-t border-b-0 border-slate-200/85 pb-safe no-print"
    >
      <div className="grid grid-cols-5 h-[58px] px-1">
        {PRIMARY_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          const showBadge =
            tab.id === 'accounting' && kpis.pendingDispatchCount > 0
              ? kpis.pendingDispatchCount
              : null;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-xl transition-colors cursor-pointer ${
                isActive ? 'text-[#16324f]' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <div
                className={`relative px-2.5 py-1 rounded-full transition-colors ${
                  isActive ? 'bg-[#16324f]/10' : ''
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-[#16324f]' : 'text-slate-500'}`}
                />
                {showBadge !== null && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-amber-500 text-white text-[9px] font-mono-num font-bold flex items-center justify-center leading-none">
                    {showBadge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] leading-none whitespace-nowrap ${
                  isActive ? 'font-bold text-[#16324f]' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          aria-label="Open all ERP modules menu"
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-xl transition-colors cursor-pointer ${
            isMoreActive ? 'text-[#16324f]' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <div
            className={`relative px-2.5 py-1 rounded-full transition-colors ${
              isMoreActive ? 'bg-[#16324f]/10' : ''
            }`}
          >
            <Menu className="w-4 h-4" />
            {kpis.lowStockCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-teal-600 text-white text-[9px] font-mono-num font-bold flex items-center justify-center leading-none">
                {kpis.lowStockCount}
              </span>
            )}
          </div>
          <span
            className={`text-[10px] leading-none whitespace-nowrap ${
              isMoreActive ? 'font-bold text-[#16324f]' : 'font-medium'
            }`}
          >
            More
          </span>
        </button>
      </div>
    </nav>
  );
}
