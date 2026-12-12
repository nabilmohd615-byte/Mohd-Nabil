import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  LogIn,
  LogOut,
  RefreshCw,
  Save,
  Share2,
  Smartphone,
  Upload,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { downloadFile } from '../utils/download';
import { productsToCsv, validateErpBackup } from '../utils/erpLogic';

const CURRENCIES = [
  { code: 'SAR', symbol: 'SAR ', label: 'SAR — Saudi Riyal' },
  { code: 'USD', symbol: '$', label: 'USD ($) — US Dollar' },
  { code: 'BDT', symbol: '৳', label: 'BDT (৳) — Bangladeshi Taka' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) — Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) — British Pound' },
];

export function SettingsView() {
  const {
    state,
    updateSettings,
    restoreBackup,
    resetToDemoData,
    notify,
    firebaseUser,
    cloudStatus,
    signInWithGoogle,
    signOutGoogle,
    pushLocalToCloud,
  } = useErp();

  const [companyName, setCompanyName] = useState(state.settings.companyName);
  const [currencyCode, setCurrencyCode] = useState(state.settings.currencyCode);
  const [showBanner, setShowBanner] = useState(state.settings.showLandingBanner);
  const [confirmReset, setConfirmReset] = useState(false);

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleInstallAndroidApp = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) notify('Operix Android App installed on your device!', 'success');
      return;
    }
    notify('In Android Chrome: tap ⋮ Menu → Install app / Add to Home screen', 'info');
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      notify('App link copied! Paste in Chrome on your phone or PWABuilder.', 'success');
    } catch {
      notify('Copy failed — copy the URL from your browser address bar.', 'error');
    }
  };

  const handleShareApp = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Operix — Arabian Glory Factory ERP',
          text: 'Install Operix Factory ERP on your Android device',
          url: appUrl,
        });
        return;
      } catch {
        // User canceled or share unsupported; fall back to copy
      }
    }
    await handleCopyUrl();
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cur = CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[0];
    updateSettings({
      companyName: companyName.trim() || 'Arabian Glory Factory',
      currencyCode: cur.code,
      currencySymbol: cur.symbol,
      showLandingBanner: showBanner,
    });
  };

  const handleExportJson = () => {
    const json = JSON.stringify(state, null, 2);
    downloadFile(json, `arabian-glory-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    notify('Full factory ERP backup exported (JSON)', 'success');
  };

  const handleExportProductsCsv = () => {
    const csv = '\uFEFF' + productsToCsv(state.products);
    downloadFile(csv, 'arabian-glory-catalog-backup.csv', 'text/csv;charset=utf-8;');
    notify('Factory catalog exported (CSV)', 'success');
  };

  const handleRestoreJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!validateErpBackup(parsed)) {
          notify('Invalid Operix backup JSON file.', 'error');
          return;
        }
        restoreBackup(parsed);
      } catch {
        notify('Could not parse JSON backup file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const isCloudConnected = Boolean(firebaseUser?.emailVerified);

  return (
    <div className="max-w-3xl space-y-5 sm:space-y-6">
      {/* Android App Install & Shareable APK Export */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-teal-700 shrink-0" />
              Android App Install &amp; APK Export
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Install Operix directly onto Android with offline support, share the app link to your phone, or generate a shareable <code>.apk</code> installer from your published URL.
            </p>
          </div>
          {isInstalled && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Installed Mode
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5">
          {!isInstalled && (
            <button
              type="button"
              onClick={() => void handleInstallAndroidApp()}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              {isInstallable ? 'Install Android App Now' : 'Install on Android Phone'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleShareApp()}
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium shadow-xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-teal-300 shrink-0" />
            Share App to Device
          </button>
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 shrink-0" />
            Copy App URL
          </button>
        </div>

        <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 sm:p-4 space-y-2 text-xs text-slate-600">
          <div className="font-semibold text-slate-800">
            How to Download &amp; Share a Standalone Android .APK File:
          </div>
          <ol className="list-decimal pl-4 space-y-1">
            <li>
              Publish/Share your Operix app and copy your public URL (
              <span className="font-mono-num text-slate-800 break-all">{appUrl}</span>).
            </li>
            <li>
              Open{' '}
              <a
                href={`https://www.pwabuilder.com/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
              >
                PWABuilder.com
                <ExternalLink className="w-3 h-3" />
              </a>
              , paste your published URL, click <strong>Package for Stores → Android</strong>, and download the generated <code>.apk</code> package to share via WhatsApp, Drive, or Bluetooth.
            </li>
          </ol>
        </div>
      </div>

      {/* Firebase Cloud Database & Sync */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
              <Cloud className="w-5 h-5 text-teal-700 shrink-0" />
              Firebase Cloud Database &amp; Sync
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect your Google account to sync raw materials, molding batches, stock logs, SAR invoices, ledger entries, and XLSX backups with Cloud Firestore.
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 ${
              !isCloudConnected
                ? 'border-slate-200 bg-slate-50 text-slate-700'
                : cloudStatus === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : cloudStatus === 'syncing'
                ? 'border-slate-200 bg-slate-50 text-[#16324f]'
                : 'border-teal-200 bg-teal-50 text-teal-800'
            }`}
          >
            {!isCloudConnected ? (
              <>
                <CloudOff className="w-3.5 h-3.5" />
                Local Only
              </>
            ) : cloudStatus === 'syncing' ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Syncing...
              </>
            ) : cloudStatus === 'error' ? (
              <>
                <CloudOff className="w-3.5 h-3.5" />
                Sync Error
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Connected &amp; Synced
              </>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1 text-xs min-w-0">
            <div className="font-semibold text-slate-800 truncate">
              {isCloudConnected
                ? `Signed in as ${firebaseUser?.email || firebaseUser?.displayName || 'Google Account'}`
                : 'Offline Local Mode (Browser Storage Active)'}
            </div>
            <div className="text-slate-500">
              Firebase Project: <span className="font-mono-num text-slate-700">gleaming-rigging-1zbz0</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full sm:w-auto">
            {isCloudConnected ? (
              <>
                <button
                  type="button"
                  onClick={() => void pushLocalToCloud()}
                  className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-teal-300" />
                  Push to Cloud
                </button>
                <button
                  type="button"
                  onClick={() => void signOutGoogle()}
                  className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium shadow-xs transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-teal-300" />
                Sign in with Google to Sync
              </button>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="glass-panel rounded-2xl p-4 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
            Factory Workspace &amp; Localization Settings
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure your factory name, SAR currency formatting, and dashboard preferences
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-company" className="block text-xs font-medium text-slate-700 mb-1">
              Factory / Company Name
            </label>
            <input
              id="set-company"
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="set-currency" className="block text-xs font-medium text-slate-700 mb-1">
              Currency Format
            </label>
            <select
              id="set-currency"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={showBanner}
            onChange={(e) => setShowBanner(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 shrink-0"
          />
          <span>Show Operix corporate hero banner on Dashboard landing page</span>
        </label>

        <div className="pt-1">
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-sm font-medium shadow-xs transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4 text-teal-300" />
            Save Preferences
          </button>
        </div>
      </form>

      {/* Data Backup & Restore */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
            Data Backup, Export &amp; Restore
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            All factory records auto-save locally and sync to Firebase when connected. Export JSON or CSV backups anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download JSON Backup
          </button>
          <button
            type="button"
            onClick={handleExportProductsCsv}
            className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Catalog CSV
          </button>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Upload className="w-4 h-4 text-teal-700" />
            Restore from JSON Backup
          </div>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreJson}
            aria-label="Restore JSON backup file"
            className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-medium file:bg-white file:text-slate-700 hover:file:bg-slate-100"
          />
        </div>

        <div className="pt-2 border-t border-slate-200/75 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Reset workspace back to initial Arabian Glory Factory sample data.
          </div>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset Factory Seed Data
          </button>
        </div>
      </div>

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div
            onClick={() => setConfirmReset(false)}
            className="fixed inset-0 bg-slate-900/40"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-confirm-title"
            className="relative z-10 w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 pb-safe"
          >
            <h3 id="reset-confirm-title" className="font-display font-bold text-base text-slate-900">
              Reset Workspace Data?
            </h3>
            <p className="text-sm text-slate-600">
              This will replace current products, molding batches, invoices, stock logs, and ledger entries with the initial Arabian Glory Factory seed data.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetToDemoData();
                  setConfirmReset(false);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
