import { lazy, Suspense, useEffect, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginLockScreen } from './components/LoginLockScreen';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { QuickAddProductModal } from './components/QuickAddProductModal';
import { QuickRestockModal } from './components/QuickRestockModal';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { TopHeader } from './components/TopHeader';
import { ErpProvider, useErp } from './context/ErpContext';
import { isSessionUnlocked, setSessionUnlocked } from './utils/authLock';

const loadProductsView = () =>
  import('./components/ProductsView').then((m) => ({ default: m.ProductsView }));
const loadProductionView = () =>
  import('./components/ProductionView').then((m) => ({ default: m.ProductionView }));
const loadInventoryView = () =>
  import('./components/InventoryView').then((m) => ({ default: m.InventoryView }));
const loadAccountingView = () =>
  import('./components/AccountingView').then((m) => ({ default: m.AccountingView }));
const loadPartiesView = () =>
  import('./components/PartiesView').then((m) => ({ default: m.PartiesView }));
const loadReportsView = () =>
  import('./components/ReportsView').then((m) => ({ default: m.ReportsView }));
const loadSettingsView = () =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }));
const loadXlsxVaultView = () =>
  import('./components/XlsxVaultView').then((m) => ({ default: m.XlsxVaultView }));

const ProductsView = lazy(loadProductsView);
const ProductionView = lazy(loadProductionView);
const InventoryView = lazy(loadInventoryView);
const AccountingView = lazy(loadAccountingView);
const PartiesView = lazy(loadPartiesView);
const ReportsView = lazy(loadReportsView);
const SettingsView = lazy(loadSettingsView);
const XlsxVaultView = lazy(loadXlsxVaultView);

function SectionSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading section">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="h-24 rounded-2xl bg-white/70 border border-slate-200/70" />
        <div className="h-24 rounded-2xl bg-white/70 border border-slate-200/70" />
        <div className="h-24 rounded-2xl bg-white/70 border border-slate-200/70 hidden lg:block" />
      </div>
      <div className="h-64 rounded-2xl bg-white/70 border border-slate-200/70" />
    </div>
  );
}

function OperixShell({ onLock }: { onLock: () => void }) {
  const { activeSection } = useErp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Idle-prefetch all route chunks right after shell mounts so every nav click is instantaneous
  useEffect(() => {
    const warmAll = () => {
      void Promise.all([
        loadProductsView(),
        loadProductionView(),
        loadInventoryView(),
        loadAccountingView(),
        loadPartiesView(),
        loadReportsView(),
        loadSettingsView(),
        loadXlsxVaultView(),
      ]);
    };

    const timer = globalThis.setTimeout(warmAll, 40);
    return () => globalThis.clearTimeout(timer);
  }, []);

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'products':
        return <ProductsView />;
      case 'production':
        return <ProductionView />;
      case 'inventory':
        return <InventoryView />;
      case 'accounting':
        return <AccountingView />;
      case 'parties':
        return <PartiesView />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return <SettingsView />;
      case 'xlsx-vault':
        return <XlsxVaultView />;
    }
  };

  return (
    <div className="min-h-dvh flex text-slate-900">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onLock={onLock}
        />

        <main className="flex-1 px-3.5 py-4 sm:p-5 lg:p-6 pb-20 lg:pb-7 max-w-[1440px] w-full mx-auto">
          <div key={activeSection} className="view-enter">
            <Suspense fallback={<SectionSkeleton />}>{renderSection()}</Suspense>
          </div>
        </main>
      </div>

      <MobileBottomNav onOpenMore={() => setMobileMenuOpen(true)} />
      <OfflineIndicator />
      <QuickAddProductModal />
      <QuickRestockModal />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  const [unlocked, setUnlocked] = useState<boolean>(() => isSessionUnlocked());

  const handleUnlock = () => {
    setSessionUnlocked(true);
    setUnlocked(true);
  };

  const handleLock = () => {
    setSessionUnlocked(false);
    setUnlocked(false);
  };

  return (
    <ErrorBoundary>
      <ErpProvider>
        {unlocked ? (
          <OperixShell onLock={handleLock} />
        ) : (
          <LoginLockScreen onUnlock={handleUnlock} />
        )}
      </ErpProvider>
    </ErrorBoundary>
  );
}
