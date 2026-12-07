import { useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, CloudOff, Lock, Menu, Plus, RefreshCw, Search, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { NavSection } from '../types/erp';
import { formatCurrency } from '../utils/erpLogic';
import { OperixTopRightLogo } from './OperixLogo';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  products: 'Products',
  inventory: 'Inventory & Stock Control',
  accounting: 'Accounting & Invoices',
  parties: 'Suppliers & Customers',
  reports: 'Reports & Analytics',
  settings: 'Settings & Backup',
  'xlsx-vault': 'Upload XLSX File',
};

export function TopHeader({
  onOpenMobileMenu,
  onLock,
}: {
  onOpenMobileMenu: () => void;
  onLock: () => void;
}) {
  const {
    activeSection,
    setActiveSection,
    globalSearch,
    setGlobalSearch,
    openQuickAdd,
    state,
    firebaseUser,
    cloudStatus,
    signInWithGoogle,
  } = useErp();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchFocused, setSearchFocused] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openQuickAdd(null);
      } else if (!inInput && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openQuickAdd]);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;
    const products = state.products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
      )
      .slice(0, 4);
    const invoices = state.invoices
      .filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q)
      )
      .slice(0, 3);
    const parties = state.parties
      .filter(
        (party) =>
          party.name.toLowerCase().includes(q) ||
          party.phone.toLowerCase().includes(q)
      )
      .slice(0, 3);
    return { products, invoices, parties };
  }, [globalSearch, state.invoices, state.parties, state.products]);

  const hasDropdownResults =
    searchFocused &&
    searchResults &&
    (searchResults.products.length > 0 ||
      searchResults.invoices.length > 0 ||
      searchResults.parties.length > 0);

  return (
    <header className="glass-header sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-white/80 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="hidden sm:flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-400">Operix</span>
          <span aria-hidden="true" className="text-slate-300">/</span>
          <h1 className="font-display font-semibold text-slate-900 truncate">
            {SECTION_TITLES[activeSection]}
          </h1>
        </div>
      </div>

      <div className="relative flex-1 max-w-md">
        <label htmlFor="global-erp-search" className="sr-only">
          Global search across products, invoices, and contacts
        </label>
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={searchInputRef}
          id="global-erp-search"
          type="text"
          value={globalSearch}
          onChange={(e) => setGlobalSearch(e.target.value)}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
          placeholder="Search products, SKUs, invoices..."
          className="w-full h-10 pl-10 pr-8 rounded-xl bg-white/80 border border-slate-200/90 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
        />
        {globalSearch && (
          <button
            type="button"
            onClick={() => setGlobalSearch('')}
            aria-label="Clear global search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {hasDropdownResults && searchResults && (
          <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-xl p-2 z-50 space-y-2">
            {searchResults.products.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                  Products
                </div>
                {searchResults.products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={() => {
                      setActiveSection('products');
                      setSearchFocused(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-indigo-50/80 text-left text-sm transition-colors"
                  >
                    <span className="truncate font-medium text-slate-800">
                      {p.name}{' '}
                      <span className="text-xs text-slate-400 font-mono-num">({p.sku})</span>
                    </span>
                    <span className="text-xs font-mono-num text-slate-600 shrink-0 ml-2">
                      {p.currentStock} {p.unit} · {formatCurrency(p.sellingPrice, state.settings.currencySymbol)}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.invoices.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                  Invoices
                </div>
                {searchResults.invoices.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onMouseDown={() => {
                      setActiveSection('accounting');
                      setSearchFocused(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-indigo-50/80 text-left text-sm transition-colors"
                  >
                    <span className="truncate font-medium text-slate-800">
                      {inv.invoiceNumber} — {inv.customerName}
                    </span>
                    <span className="text-xs font-mono-num text-slate-600 shrink-0 ml-2">
                      {formatCurrency(inv.totalAmount, state.settings.currencySymbol)}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.parties.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                  Suppliers & Customers
                </div>
                {searchResults.parties.map((party) => (
                  <button
                    key={party.id}
                    type="button"
                    onMouseDown={() => {
                      setActiveSection('parties');
                      setSearchFocused(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-indigo-50/80 text-left text-sm transition-colors"
                  >
                    <span className="truncate font-medium text-slate-800">{party.name}</span>
                    <span className="text-xs text-slate-500 capitalize shrink-0 ml-2">
                      {party.type}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={() => openQuickAdd(null)}
          aria-label="Quick Add Product (Alt+N)"
          className="inline-flex items-center gap-2 h-10 px-3.5 sm:px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-sm font-medium shadow-[0_4px_14px_rgba(79,70,229,0.28)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Quick Add Product</span>
          <span className="sm:hidden">Add</span>
          <kbd className="hidden xl:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white/15 rounded">
            Alt+N
          </kbd>
        </button>

        {firebaseUser?.emailVerified ? (
          <button
            type="button"
            onClick={() => setActiveSection('settings')}
            aria-label="Firebase Cloud Sync Status"
            title={`Connected as ${firebaseUser.email || 'Google user'}`}
            className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              cloudStatus === 'error'
                ? 'border-rose-200 bg-rose-50/90 text-rose-700 hover:bg-rose-100/80'
                : cloudStatus === 'syncing'
                ? 'border-indigo-200 bg-indigo-50/90 text-indigo-700 hover:bg-indigo-100/80'
                : 'border-teal-200 bg-teal-50/90 text-teal-800 hover:bg-teal-100/80'
            }`}
          >
            {cloudStatus === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : cloudStatus === 'error' ? (
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Cloud className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden xl:inline">
              {cloudStatus === 'syncing'
                ? 'Syncing...'
                : cloudStatus === 'error'
                ? 'Sync Error'
                : 'Synced'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            aria-label="Connect Firebase Cloud Sync"
            title="Connect Google account for Firebase Cloud Sync"
            className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white/85 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Connect Firebase</span>
          </button>
        )}

        <button
          type="button"
          onClick={onLock}
          aria-label="Lock website"
          title="Lock Website"
          className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white/85 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Lock</span>
        </button>

        <OperixTopRightLogo
          companyName={state.settings.companyName}
          onClick={() => setActiveSection('dashboard')}
        />
      </div>
    </header>
  );
}
