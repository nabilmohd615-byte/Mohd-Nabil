import {
  BarChart3,
  Boxes,
  Factory,
  FileSpreadsheet,
  LayoutDashboard,
  Package,
  Settings,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { NavSection } from '../types/erp';
import { OperixSidebarBrand } from './OperixLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products & Raw Materials', icon: Package },
  { id: 'production', label: 'Production & Molding', icon: Factory },
  { id: 'inventory', label: 'Inventory & Stock Ledger', icon: Boxes },
  { id: 'accounting', label: 'Dispatch, Orders & Billing', icon: Truck },
  { id: 'parties', label: 'Suppliers & Buyers', icon: Users },
  { id: 'reports', label: 'Reports & Backup', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'xlsx-vault', label: 'Upload XLSX File', icon: FileSpreadsheet },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { activeSection, setActiveSection, kpis, state } = useErp();

  const handleSelect = (id: NavSection) => {
    setActiveSection(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 sm:px-5 h-14 lg:h-16 border-b border-slate-200/70 shrink-0">
        <OperixSidebarBrand companyName={state.settings.companyName} />
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 px-3 py-3.5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const badgeCount =
            item.id === 'inventory' && kpis.lowStockCount > 0
              ? kpis.lowStockCount
              : item.id === 'accounting' && kpis.pendingDispatchCount > 0
                ? kpis.pendingDispatchCount
                : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 min-h-[42px] rounded-xl text-[13px] font-medium transition-colors duration-100 whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#16324f] text-white shadow-[0_4px_14px_rgba(22,50,79,0.24)]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-teal-300' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {badgeCount !== null && (
                <span
                  className={`text-[11px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-500/15 text-amber-800'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-slate-200/70 space-y-2.5">
        <PWAInstallButton
          variant="sidebar"
          onOpenApkSettings={() => handleSelect('settings')}
        />
        <div className="glass-surface rounded-xl p-3 text-xs text-slate-600 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-medium text-slate-800 whitespace-nowrap">
            <span>Finished Stock</span>
            <span className="font-mono-num">{kpis.finishedGoodsUnits.toLocaleString()} Units</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-slate-500 whitespace-nowrap">
            <span>Raw Polymer</span>
            <span className="font-mono-num">
              {kpis.rawMaterialKg.toLocaleString()} Kg ({kpis.rawMaterialTons}T)
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:flex-col lg:w-[258px] xl:w-[264px] lg:shrink-0 glass-sidebar sticky top-0 h-screen z-20 no-print">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/35"
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white shadow-2xl border-r border-slate-200 z-10 flex flex-col">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
