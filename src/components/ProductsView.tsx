import React, { useDeferredValue, useMemo, useRef, useState } from 'react';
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
import type { Product, ProductType, StockStatus } from '../types/erp';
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
  const [typeFilter, setTypeFilter] = useState<'all' | ProductType>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StockStatus>('all');
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sym = state.settings.currencySymbol;
  const deferredSearch = useDeferredValue(localSearch || globalSearch);

  const categories = useMemo(() => {
    const set = new Set(state.products.map((p) => p.category));
    return ['all', ...Array.from(set).sort()];
  }, [state.products]);

  const combinedQuery = deferredSearch.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    return state.products.filter((p) => {
      if (typeFilter !== 'all' && p.itemType !== typeFilter) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && getStockStatus(p) !== statusFilter) return false;
      if (!combinedQuery) return true;
      return (
        p.name.toLowerCase().includes(combinedQuery) ||
        p.sku.toLowerCase().includes(combinedQuery) ||
        (p.moldNo && p.moldNo.toLowerCase().includes(combinedQuery)) ||
        (p.materialGrade && p.materialGrade.toLowerCase().includes(combinedQuery)) ||
        p.category.toLowerCase().includes(combinedQuery) ||
        p.brand.toLowerCase().includes(combinedQuery)
      );
    });
  }, [categoryFilter, combinedQuery, state.products, statusFilter, typeFilter]);

  const handleExportCsv = () => {
    const csv = '\uFEFF' + productsToCsv(filteredProducts);
    downloadFile(csv, 'arabian-glory-catalog.csv', 'text/csv;charset=utf-8;');
    notify(`Exported ${filteredProducts.length} items to CSV`, 'success');
  };

  const handleDownloadTemplate = () => {
    const sample = [
      'SKU,MoldNo,Name,ItemType,Category,MaterialGrade,Brand,UnitWeight,WeightUnit,Unit,CostPrice,SellingPrice,CurrentStock,ReorderLevel',
      'RM-LDPE-09,,LDPE Film Granules,raw_material,Resin & Granules,SABIC LDPE Clear,SABIC,25,kg,Kg,5.1,0,1600,500',
      'FG-BSK-109,MLD-109,Perforated Plastic Basket 25L,finished_good,Molded Crates,HDPE Virgin / Teal,Arabian Glory,720,g,Pcs,11.5,19.5,240,60',
    ].join('\n');
    downloadFile('\uFEFF' + sample, 'arabian-glory-import-template.csv', 'text/csv;charset=utf-8;');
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
    <div className="space-y-4 sm:space-y-5">
      {/* Toolbar */}
      <div className="glass-panel rounded-2xl p-3.5 sm:p-5 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {/* Dual-Type Filter */}
            <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'All Items' },
                  { id: 'raw_material', label: 'Raw Materials' },
                  { id: 'finished_good', label: 'Finished Goods' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === tab.id
                      ? 'bg-[#16324f] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[180px] sm:min-w-[210px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search SKU, Mold No, Grade..."
                aria-label="Filter catalog items"
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white/90 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white/90 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'All Categories' : c}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'All Stock' },
                  { id: 'in_stock', label: 'In Stock' },
                  { id: 'low_stock', label: 'Low' },
                  { id: 'out_of_stock', label: 'Out' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsImportOpen(true);
                setImportErrors([]);
              }}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white/90 hover:bg-white text-slate-700 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white/90 hover:bg-white text-slate-700 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => openQuickAdd(null)}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium shadow-xs transition-colors whitespace-nowrap cursor-pointer ml-auto sm:ml-0"
            >
              <Plus className="w-3.5 h-3.5 text-teal-300" />
              New Item
            </button>
          </div>
        </div>
      </div>

      {/* Catalog Card List (Mobile) + Table (Tablet/Laptop) */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200/75 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-900 font-mono-num">{filteredProducts.length}</strong>{' '}
            of <strong className="text-slate-900 font-mono-num">{state.products.length}</strong> factory items
          </span>
          <span className="font-mono-num hidden sm:inline">
            Filtered Stock Cost:{' '}
            {formatCurrency(
              filteredProducts.reduce((s, p) => s + p.currentStock * p.costPrice, 0),
              sym
            )}
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">No items match your current filter.</p>
            <p className="text-xs text-slate-500">
              Adjust your search or add a Raw Material / Finished Good to the catalog.
            </p>
            <button
              type="button"
              onClick={() => openQuickAdd(null)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16324f] text-white text-xs font-medium hover:bg-[#0f243a]"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Item
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-200/70">
              {filteredProducts.map((product) => {
                const status = getStockStatus(product);
                return (
                  <div key={product.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                          {product.sku}
                          {product.moldNo ? ` · ${product.moldNo}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-num font-bold text-sm text-slate-900">
                          {product.currentStock} {product.unit}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400">
                          Min {product.reorderLevel}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        <span className={product.itemType === 'raw_material' ? 'font-medium text-teal-700' : 'font-medium text-[#16324f]'}>
                          {product.itemType === 'raw_material' ? 'Raw Material' : 'Finished'}
                        </span>
                        {' · '}
                        {product.materialGrade || product.category}
                      </span>
                      <span className="font-mono-num text-slate-700">
                        Cost {formatCurrency(product.costPrice, sym)}
                        {product.sellingPrice > 0 ? ` · Sell ${formatCurrency(product.sellingPrice, sym)}` : ''}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div>
                        {status === 'in_stock' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {getStockStatusLabel(status)}
                          </span>
                        )}
                        {status === 'low_stock' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {getStockStatusLabel(status)}
                          </span>
                        )}
                        {status === 'out_of_stock' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                            <XCircle className="w-3.5 h-3.5" />
                            {getStockStatusLabel(status)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQuickRestockProductId(product.id)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 text-xs font-semibold hover:bg-teal-100 whitespace-nowrap"
                        >
                          {product.itemType === 'raw_material' ? 'GRN' : 'Restock'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openQuickAdd(product)}
                          aria-label={`Edit ${product.name}`}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#16324f]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(product)}
                          aria-label={`Delete ${product.name}`}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Laptop / Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                    <th className="text-left font-medium px-5 py-3">Item · SKU / Mold</th>
                    <th className="text-left font-medium px-3 py-3">Type · Grade / Color</th>
                    <th className="text-right font-medium px-3 py-3 hidden xl:table-cell">Weight</th>
                    <th className="text-right font-medium px-3 py-3">Cost</th>
                    <th className="text-right font-medium px-3 py-3">Selling</th>
                    <th className="text-right font-medium px-3 py-3">Stock</th>
                    <th className="text-left font-medium px-3 py-3">Status</th>
                    <th className="text-right font-medium px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {filteredProducts.map((product) => {
                    const status = getStockStatus(product);
                    return (
                      <tr key={product.id} className="hover:bg-white/70 transition-colors">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900">{product.name}</div>
                          <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                            {product.sku}
                            {product.moldNo ? ` · Mold: ${product.moldNo}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="font-medium text-slate-800">
                            <span className={product.itemType === 'raw_material' ? 'text-teal-700' : 'text-[#16324f]'}>
                              {product.itemType === 'raw_material' ? 'Raw Material' : 'Finished Good'}
                            </span>
                            <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                            <span className="text-slate-600">{product.category}</span>
                          </div>
                          <div className="text-slate-500 mt-0.5">{product.materialGrade}</div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-xs text-slate-600 whitespace-nowrap hidden xl:table-cell">
                          {product.unitWeight > 0 ? `${product.unitWeight} ${product.weightUnit}` : '—'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-slate-600 whitespace-nowrap">
                          {formatCurrency(product.costPrice, sym)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num font-medium text-slate-900 whitespace-nowrap">
                          {product.itemType === 'raw_material' && product.sellingPrice === 0
                            ? 'Internal Use'
                            : formatCurrency(product.sellingPrice, sym)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                          <div>{product.currentStock} {product.unit}</div>
                          <div className="text-[11px] font-normal text-slate-400">
                            Min: {product.reorderLevel}
                          </div>
                        </td>
                        <td className="px-3 py-3">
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
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setQuickRestockProductId(product.id)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {product.itemType === 'raw_material' ? 'GRN' : 'Restock'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openQuickAdd(product)}
                              aria-label={`Edit ${product.name}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-[#16324f] hover:bg-slate-100 transition-colors cursor-pointer"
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
          </>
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
              Remove Catalog Item?
            </h3>
            <p className="text-sm text-slate-600">
              Remove <strong>{confirmDelete.name}</strong> ({confirmDelete.sku}) from Arabian Glory Factory catalog? Historical stock &amp; batch logs remain preserved.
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
                <FileSpreadsheet className="w-5 h-5 text-teal-700" />
                <h3 id="csv-import-title" className="font-display font-bold text-base text-slate-900">
                  Bulk Import Factory Catalog (CSV / Excel)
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
                className="font-medium text-teal-700 hover:text-teal-900"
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
              placeholder="SKU,MoldNo,Name,ItemType,Category,MaterialGrade,Brand,UnitWeight,WeightUnit,Unit,CostPrice,SellingPrice,CurrentStock,ReorderLevel"
              className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-teal-600/30"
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
                className="px-4 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-sm font-medium"
              >
                Import Items
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
