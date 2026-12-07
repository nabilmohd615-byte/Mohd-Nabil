import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AccountingView } from './components/AccountingView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryView } from './components/InventoryView';
import { LoginLockScreen } from './components/LoginLockScreen';
import { PartiesView } from './components/PartiesView';
import { ProductionView } from './components/ProductionView';
import { ProductsView } from './components/ProductsView';
import { QuickAddProductModal } from './components/QuickAddProductModal';
import { QuickRestockModal } from './components/QuickRestockModal';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { TopHeader } from './components/TopHeader';
import { XlsxVaultView } from './components/XlsxVaultView';
import { ErpProvider, useErp } from './context/ErpContext';
import { isSessionUnlocked, setSessionUnlocked } from './utils/authLock';

function OperixShell({ onLock }: { onLock: () => void }) {
  const { activeSection } = useErp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    <div className="min-h-screen flex text-slate-900">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onLock={onLock}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {renderSection()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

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
