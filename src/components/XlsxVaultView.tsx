import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  FileSpreadsheet,
  HardDriveUpload,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { StoredXlsxFile } from '../types/erp';
import { createId } from '../utils/erpLogic';
import {
  deleteCloudXlsxFile,
  listCloudXlsxFiles,
  syncXlsxFileToCloud,
} from '../utils/firestoreSync';
import {
  deleteXlsxVaultFile,
  downloadStoredXlsxFile,
  fileToBase64,
  formatFileSize,
  listXlsxVaultFiles,
  saveXlsxVaultFile,
} from '../utils/xlsxVaultStorage';

export function XlsxVaultView() {
  const { notify, firebaseUser } = useErp();
  const cloudUid = firebaseUser?.emailVerified ? firebaseUser.uid : null;

  const [files, setFiles] = useState<StoredXlsxFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<StoredXlsxFile | null>(null);
  const [error, setError] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    const localList = await listXlsxVaultFiles();
    if (!cloudUid) {
      setFiles(localList);
      setLoading(false);
      return;
    }

    try {
      const cloudList = await listCloudXlsxFiles(cloudUid);
      const mergedMap = new Map<string, StoredXlsxFile>();
      for (const item of localList) {
        mergedMap.set(item.id, item);
      }
      for (const item of cloudList) {
        if (!mergedMap.has(item.id)) {
          mergedMap.set(item.id, item);
          await saveXlsxVaultFile(item);
        }
      }
      const merged = Array.from(mergedMap.values()).sort((a, b) =>
        b.uploadedAt.localeCompare(a.uploadedAt)
      );
      setFiles(merged);
    } catch {
      setFiles(localList);
      notify('Loaded local XLSX files (cloud sync unavailable)', 'info');
    } finally {
      setLoading(false);
    }
  }, [cloudUid, notify]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setError('');
    setSelectedFile(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedFile) {
      setError('Please select an .xlsx or spreadsheet file to save.');
      return;
    }

    setIsSaving(true);
    try {
      const dataBase64 = await fileToBase64(selectedFile);
      const record: StoredXlsxFile = {
        id: createId('xlsx'),
        fileName: selectedFile.name,
        fileSize: selectedFile.size,
        mimeType:
          selectedFile.type ||
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        note: note.trim() || 'Emergency Backup Workbook',
        uploadedAt: new Date().toISOString(),
        dataBase64,
      };
      await saveXlsxVaultFile(record);
      let cloudMsg = 'permanently in XLSX Vault';
      if (cloudUid) {
        try {
          const synced = await syncXlsxFileToCloud(cloudUid, record);
          cloudMsg = synced
            ? 'in Browser Vault & Firebase Cloud'
            : 'in Browser Vault (exceeds 1 MB Firestore limit for cloud sync)';
        } catch {
          cloudMsg = 'in Browser Vault (cloud upload failed)';
        }
      }
      setFiles((prev) => [record, ...prev]);
      setSelectedFile(null);
      setNote('');
      if (inputRef.current) inputRef.current.value = '';
      notify(`Saved "${record.fileName}" ${cloudMsg}`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save file.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = (record: StoredXlsxFile) => {
    downloadStoredXlsxFile(record);
    notify(`Downloaded "${record.fileName}"`, 'success');
  };

  const handleDelete = async (record: StoredXlsxFile) => {
    await deleteXlsxVaultFile(record.id);
    if (cloudUid) {
      try {
        await deleteCloudXlsxFile(cloudUid, record.id);
      } catch {
        // Local delete completed; cloud delete logged via handleFirestoreError
      }
    }
    setFiles((prev) => prev.filter((f) => f.id !== record.id));
    setConfirmDelete(null);
    notify(`Removed "${record.fileName}"`, 'info');
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="glass-panel rounded-2xl p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-slate-500">Saved Workbooks</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-slate-900 tabular-nums mt-1">
            {files.length}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-slate-500">Vault Storage Used</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-indigo-700 tabular-nums mt-1">
            {formatFileSize(files.reduce((sum, f) => sum + f.fileSize, 0))}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 glass-panel rounded-2xl p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-slate-500">Persistence Mode</div>
          <div className="font-display font-bold text-base sm:text-lg text-teal-700 mt-1 flex items-center gap-2">
            {cloudUid ? (
              <>
                <Cloud className="w-5 h-5 shrink-0" />
                Browser + Firebase Cloud
              </>
            ) : (
              <>
                <ShieldCheck className="w-5 h-5 shrink-0" />
                Lifetime Browser Vault
              </>
            )}
          </div>
        </div>
      </div>

      {/* Upload Form + Saved Files Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 items-start">
        <form
          onSubmit={handleUploadSubmit}
          className="xl:col-span-4 glass-panel rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="font-display font-bold text-base text-slate-900">
              Upload XLSX File (Lifetime Storage)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Save Excel workbooks permanently in this browser so you can download them anytime in an emergency.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs"
            >
              {error}
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 sm:p-6 text-center transition-colors ${
              dragActive
                ? 'border-indigo-500 bg-indigo-50/70'
                : 'border-slate-300 bg-white/60 hover:border-indigo-400'
            }`}
          >
            <UploadCloud className="w-8 h-8 text-indigo-600 mx-auto mb-2" />
            <div className="text-sm font-medium text-slate-800 break-words">
              {selectedFile ? selectedFile.name : 'Drop your .xlsx file here or browse'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {selectedFile
                ? `${formatFileSize(selectedFile.size)} ready to save`
                : 'Supports .xlsx, .xls, and .csv spreadsheets'}
            </div>
            <label className="mt-4 min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer shadow-xs">
              <span>Choose XLSX File</span>
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
                aria-label="Choose XLSX file to upload"
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <label htmlFor="xlsx-note" className="block text-xs font-medium text-slate-700 mb-1">
              Label / Emergency Note (optional)
            </label>
            <input
              id="xlsx-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Master Stock & Accounts Dec 2026"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full h-11 sm:h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium shadow-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <HardDriveUpload className="w-4 h-4" />
            {isSaving ? 'Saving to Vault...' : 'Save XLSX Permanently'}
          </button>
        </form>

        {/* Stored Files Archive */}
        <div className="xl:col-span-8 glass-panel rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200/75 flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Saved XLSX Archive (Emergency Download)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Files stay saved across reloads and sessions until you remove them
              </p>
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading saved XLSX files...
            </div>
          ) : files.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-medium text-slate-700">
                No XLSX files uploaded yet
              </div>
              <p className="text-xs text-slate-500">
                Upload an Excel workbook to store it permanently for emergency download.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Workbook Cards */}
              <div className="md:hidden divide-y divide-slate-200/70">
                {files.map((file) => (
                  <div key={file.id} className="p-4 space-y-2.5 bg-white/40">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-slate-900 flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-teal-600 shrink-0" />
                          <span className="truncate">{file.fileName}</span>
                        </div>
                        <div className="text-xs text-slate-500 pl-6 truncate mt-0.5">{file.note}</div>
                      </div>
                      <div className="text-right text-[11px] font-mono-num text-slate-500 shrink-0">
                        <div>{formatFileSize(file.fileSize)}</div>
                        <div>
                          {new Date(file.uploadedAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleDownload(file)}
                        aria-label={`Download ${file.fileName}`}
                        className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Workbook
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(file)}
                        aria-label={`Delete ${file.fileName}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                      <th className="text-left font-medium px-5 py-3">File Name &amp; Note</th>
                      <th className="text-right font-medium px-3 py-3">Size</th>
                      <th className="text-left font-medium px-3 py-3">Saved On</th>
                      <th className="text-right font-medium px-5 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60">
                    {files.map((file) => (
                      <tr key={file.id} className="hover:bg-white/70 transition-colors">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900 flex items-center gap-2">
                            <FileSpreadsheet className="w-4 h-4 text-teal-600 shrink-0" />
                            <span className="truncate max-w-[180px] lg:max-w-[240px]">{file.fileName}</span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 pl-6 truncate max-w-[220px]">{file.note}</div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-xs text-slate-600 whitespace-nowrap">
                          {formatFileSize(file.fileSize)}
                        </td>
                        <td className="px-3 py-3 text-xs font-mono-num text-slate-500 whitespace-nowrap">
                          <div>
                            {new Date(file.uploadedAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(file.uploadedAt).toLocaleTimeString('en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownload(file)}
                              aria-label={`Download ${file.fileName}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(file)}
                              aria-label={`Delete ${file.fileName}`}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div
            onClick={() => setConfirmDelete(null)}
            className="fixed inset-0 bg-slate-900/40"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-xlsx-title"
            className="relative z-10 w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 pb-safe"
          >
            <h3 id="delete-xlsx-title" className="font-display font-bold text-base text-slate-900">
              Delete Saved File?
            </h3>
            <p className="text-sm text-slate-600">
              Remove <strong>{confirmDelete.fileName}</strong> from your lifetime XLSX vault?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(confirmDelete)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium"
              >
                Delete File
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
