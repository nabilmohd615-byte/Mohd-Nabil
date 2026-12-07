import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Product, StockStatus } from '../types/erp';
import { downloadFile } from '../utils/download';
import {
  formatCurrency,
  getStockStatus,
  getStockStatusLabel,
  parseProductsCsv,
  productsToCsv,
} from '../utils/erpLogic';

export function ProductsView() {
  const {
    state,
    globalSearch,
    openQuickAdd,
    deleteProduct,
    importProductsBulk,
    setQuickRestockProductId,
    notify,
  } = useErp();

  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StockStatus>('all');
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sym = state.settings.currencySymbol;

  const categories = useMemo(() => {
    const set = new Set(state.products.map((p) => p.category));
    return ['all', ...Array.from(set).sort()];
  }, [state.products]);

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    return state.products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && getStockStatus(p) !== statusFilter) return false;
      if (!combinedQuery) return true;
      return (
        p.name.toLowerCase().includes(combinedQuery) ||
        p.sku.toLowerCase().includes(combinedQuery) ||
        p.category.toLowerCase().includes(combinedQuery) ||
        p.brand.toLowerCase().includes(combinedQuery)
      );
    });
  }, [categoryFilter, combinedQuery, state.products, statusFilter]);

  const handleExportCsv = () => {
    const csv = '\uFEFF' + productsToCsv(filteredProducts);
    downloadFile(csv, 'operix-products.csv', 'text/csv;charset=utf-8;');
    notify(`Exported ${filteredProducts.length} products to CSV`, 'success');
  };

  const handleDownloadTemplate = () => {
    const sample = [
      'SKU,Name,Category,Brand,Unit,CostPrice,SellingPrice,CurrentStock,ReorderLevel',
      'OPX-2001,USB Receipt Printer,POS Hardware,Epson,Pcs,120,185,15,5',
      'OPX-2002,Packing Tape 48mm (6 Pack),Packaging,3M,Pack,8.5,14,40,10',
    ].join('\n');
    downloadFile('\uFEFF' + sample, 'operix-import-template.csv', 'text/csv;charset=utf-8;');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setImportErrors([]);
    };
    reader.readAsText(file);
  };

  const handleRunImport = () => {
    const { products, errors } = parseProductsCsv(csvText);
    if (errors.length > 0 && products.length === 0) {
      setImportErrors(errors);
      return;
    }
    if (products.length > 0) {
      importProductsBulk(products);
    }
    if (errors.length > 0) {
      setImportErrors(errors);
    } else {
      setIsImportOpen(false);
      setCsvText('');
      setImportErrors([]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[210px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter products by name, SKU, brand..."
              aria-label="Filter products"
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white/90 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'All Categories' : c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'in_stock', label: 'In Stock' },
                { id: 'low_stock', label: 'Low Stock' },
                { id: 'out_of_stock', label: 'Out' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsImportOpen(true);
              setImportErrors([]);
            }}
            className="inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border border-slate-200 bg-white/90 hover:bg-white text-slate-700 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border border-slate-200 bg-white/90 hover:bg-white text-slate-700 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => openQuickAdd(null)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Product
          </button>
        </div>
      </div>

      {/* Product Catalog Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-6 py-3.5 border-b border-slate-200/75 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-900 font-mono-num">{filteredProducts.length}</strong>{' '}
            of <strong className="text-slate-900 font-mono-num">{state.products.length}</strong> products
          </span>
          <span className="font-mono-num hidden sm:inline">
            Catalog Cost:{' '}
            {formatCurrency(
              filteredProducts.reduce((s, p) => s + p.currentStock * p.costPrice, 0),
              sym
            )}
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">No products match your current filter.</p>
            <p className="text-xs text-slate-500">
              Adjust your search or add a new product to the catalog.
            </p>
            <button
              type="button"
              onClick={() => openQuickAdd(null)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Product
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                  <th className="text-left font-medium px-6 py-3">SKU / Product</th>
                  <th className="text-left font-medium px-4 py-3">Category · Brand</th>
                  <th className="text-right font-medium px-4 py-3">Cost</th>
                  <th className="text-right font-medium px-4 py-3">Selling</th>
                  <th className="text-right font-medium px-4 py-3">Stock</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {filteredProducts.map((product) => {
                  const status = getStockStatus(product);
                  return (
                    <tr key={product.id} className="hover:bg-white/70 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                          {product.sku} · Reorder at {product.reorderLevel} {product.unit}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 text-xs">
                        <span className="text-slate-800 font-medium">{product.category}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                        <span>{product.brand}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-num text-slate-600">
                        {formatCurrency(product.costPrice, sym)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-num font-medium text-slate-900">
                        {formatCurrency(product.sellingPrice, sym)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-num font-semibold text-slate-900">
                        {product.currentStock} {product.unit}
                      </td>
                      <td className="px-4 py-3.5">
                        {status === 'in_stock' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {getStockStatusLabel(status)}
                          </span>
                        )}
                        {status === 'low_stock' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {getStockStatusLabel(status)}
                          </span>
                        )}
                        {status === 'out_of_stock' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
                            <XCircle className="w-3.5 h-3.5" />
                            {getStockStatusLabel(status)}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {status !== 'in_stock' && (
                            <button
                              type="button"
                              onClick={() => setQuickRestockProductId(product.id)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                            >
                              Restock
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openQuickAdd(product)}
                            aria-label={`Edit ${product.name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(product)}
                            aria-label={`Delete ${product.name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setConfirmDelete(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-prod-title"
            className="relative z-10 w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <h3 id="delete-prod-title" className="font-display font-bold text-base text-slate-900">
              Delete Product?
            </h3>
            <p className="text-sm text-slate-600">
              Remove <strong>{confirmDelete.name}</strong> ({confirmDelete.sku}) from the product catalog? Historical stock logs will be preserved.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteProduct(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Bulk Import Modal */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsImportOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="csv-import-title"
            className="relative z-10 w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                <h3 id="csv-import-title" className="font-display font-bold text-base text-slate-900">
                  Bulk Import Products (CSV / Excel)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                aria-label="Close CSV import modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>Upload a `.csv` file exported from Excel or paste CSV rows below.</span>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="font-medium text-indigo-600 hover:text-indigo-800"
              >
                Download Sample CSV
              </button>
            </div>

            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-medium file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100"
              />
            </div>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="SKU,Name,Category,Brand,Unit,CostPrice,SellingPrice,CurrentStock,ReorderLevel"
              className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />

            {importErrors.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-1 max-h-28 overflow-y-auto">
                {importErrors.map((err, idx) => (
                  <div key={idx}>{err}</div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRunImport}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
              >
                Import Products
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
