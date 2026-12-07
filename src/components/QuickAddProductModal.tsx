import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, Save, X } from 'lucide-react';
import { EMPTY_PRODUCT_DRAFT, useErp } from '../context/ErpContext';
import type { ProductDraft } from '../types/erp';
import { formatCurrency } from '../utils/erpLogic';

const UNIT_OPTIONS = ['Pcs', 'Kg', 'Box', 'Pack', 'Roll', 'Liter', 'Set', 'Meter'];
const CATEGORY_SUGGESTIONS = [
  'POS Hardware',
  'Consumables',
  'Packaging',
  'Warehouse Gear',
  'Tracking & IoT',
  'Electronics',
  'General',
];

export function QuickAddProductModal() {
  const {
    isQuickAddOpen,
    closeQuickAdd,
    editingProduct,
    productDraft,
    saveProductDraft,
    clearProductDraft,
    saveProduct,
    state,
  } = useErp();

  const [form, setForm] = useState<ProductDraft>(EMPTY_PRODUCT_DRAFT);
  const [error, setError] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);

  useEffect(() => {
    if (!isQuickAddOpen) return;
    setError('');
    if (editingProduct) {
      setDraftRestored(false);
      setForm({
        sku: editingProduct.sku,
        name: editingProduct.name,
        category: editingProduct.category,
        brand: editingProduct.brand,
        unit: editingProduct.unit,
        costPrice: String(editingProduct.costPrice),
        sellingPrice: String(editingProduct.sellingPrice),
        currentStock: String(editingProduct.currentStock),
        reorderLevel: String(editingProduct.reorderLevel),
      });
    } else if (
      productDraft &&
      (productDraft.name.trim() || productDraft.sku.trim() || productDraft.costPrice)
    ) {
      setForm(productDraft);
      setDraftRestored(true);
    } else {
      setDraftRestored(false);
      setForm({
        ...EMPTY_PRODUCT_DRAFT,
        sku: `OPX-${1010 + state.products.length}`,
      });
    }
  }, [editingProduct, isQuickAddOpen, productDraft, state.products.length]);

  const handleFieldChange = (field: keyof ProductDraft, value: string) => {
    const next = { ...form, [field]: value };
    setForm(next);
    if (!editingProduct) {
      saveProductDraft(next);
    }
  };

  const handleDiscardDraft = () => {
    clearProductDraft();
    setDraftRestored(false);
    setForm({
      ...EMPTY_PRODUCT_DRAFT,
      sku: `OPX-${1010 + state.products.length}`,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sku = form.sku.trim();
    const name = form.name.trim();
    const category = form.category.trim() || 'General';
    const brand = form.brand.trim() || 'Standard';
    const costPrice = Number(form.costPrice);
    const sellingPrice = Number(form.sellingPrice);
    const currentStock = Number(form.currentStock || 0);
    const reorderLevel = Number(form.reorderLevel || 0);

    if (!sku) {
      setError('SKU / Barcode is required.');
      return;
    }
    if (!name) {
      setError('Product Name is required.');
      return;
    }
    if (!Number.isFinite(costPrice) || costPrice < 0) {
      setError('Enter a valid non-negative Cost Price.');
      return;
    }
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      setError('Enter a valid non-negative Selling Price.');
      return;
    }
    if (!Number.isFinite(currentStock) || currentStock < 0) {
      setError('Current Stock must be zero or positive.');
      return;
    }
    if (!Number.isFinite(reorderLevel) || reorderLevel < 0) {
      setError('Reorder Level must be zero or positive.');
      return;
    }

    saveProduct(
      {
        sku,
        name,
        category,
        brand,
        unit: form.unit || 'Pcs',
        costPrice,
        sellingPrice,
        currentStock,
        reorderLevel,
      },
      editingProduct?.id
    );
    closeQuickAdd();
  };

  const costNum = Number(form.costPrice) || 0;
  const sellNum = Number(form.sellingPrice) || 0;
  const marginValue = sellNum - costNum;
  const marginPct = sellNum > 0 ? Math.round((marginValue / sellNum) * 1000) / 10 : 0;

  return (
    <AnimatePresence>
      {isQuickAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={closeQuickAdd}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-product-modal-title"
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl rounded-2xl bg-white/95 backdrop-blur-xl border border-white shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80">
              <div>
                <h2
                  id="quick-product-modal-title"
                  className="font-display font-bold text-lg text-slate-900"
                >
                  {editingProduct ? 'Edit Product' : 'Quick Add Product'}
                </h2>
                {!editingProduct && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {draftRestored
                      ? 'Draft restored from auto-save'
                      : 'Changes auto-save locally while you type'}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!editingProduct && (form.name || form.costPrice || form.sellingPrice) && (
                  <button
                    type="button"
                    onClick={handleDiscardDraft}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Discard Draft
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeQuickAdd}
                  aria-label="Close product modal"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {error && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="prod-sku" className="block text-xs font-medium text-slate-700 mb-1">
                    SKU / Barcode *
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    value={form.sku}
                    onChange={(e) => handleFieldChange('sku', e.target.value)}
                    placeholder="OPX-1010"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="prod-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    placeholder="e.g., Wireless Thermal Label Printer"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="prod-category" className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <input
                    id="prod-category"
                    list="operix-category-list"
                    type="text"
                    value={form.category}
                    onChange={(e) => handleFieldChange('category', e.target.value)}
                    placeholder="POS Hardware"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                  <datalist id="operix-category-list">
                    {CATEGORY_SUGGESTIONS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="prod-brand" className="block text-xs font-medium text-slate-700 mb-1">
                    Brand
                  </label>
                  <input
                    id="prod-brand"
                    type="text"
                    value={form.brand}
                    onChange={(e) => handleFieldChange('brand', e.target.value)}
                    placeholder="Zebra / Epson"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label htmlFor="prod-unit" className="block text-xs font-medium text-slate-700 mb-1">
                    Unit
                  </label>
                  <select
                    id="prod-unit"
                    value={form.unit}
                    onChange={(e) => handleFieldChange('unit', e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="prod-cost" className="block text-xs font-medium text-slate-700 mb-1">
                    Cost Price ({state.settings.currencySymbol})
                  </label>
                  <input
                    id="prod-cost"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.costPrice}
                    onChange={(e) => handleFieldChange('costPrice', e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label htmlFor="prod-sell" className="block text-xs font-medium text-slate-700 mb-1">
                    Selling Price ({state.settings.currencySymbol})
                  </label>
                  <input
                    id="prod-sell"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.sellingPrice}
                    onChange={(e) => handleFieldChange('sellingPrice', e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label htmlFor="prod-stock" className="block text-xs font-medium text-slate-700 mb-1">
                    Current Stock
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    step="1"
                    min="0"
                    value={form.currentStock}
                    onChange={(e) => handleFieldChange('currentStock', e.target.value)}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label htmlFor="prod-reorder" className="block text-xs font-medium text-slate-700 mb-1">
                    Reorder Level
                  </label>
                  <input
                    id="prod-reorder"
                    type="number"
                    step="1"
                    min="0"
                    value={form.reorderLevel}
                    onChange={(e) => handleFieldChange('reorderLevel', e.target.value)}
                    placeholder="5"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                <span className="text-slate-600">
                  Estimated Margin:{' '}
                  <strong className="font-mono-num text-slate-900">
                    {formatCurrency(marginValue, state.settings.currencySymbol)}
                  </strong>{' '}
                  ({marginPct}%)
                </span>
                <span className="text-slate-600">
                  Stock Value at Cost:{' '}
                  <strong className="font-mono-num text-slate-900">
                    {formatCurrency(
                      costNum * (Number(form.currentStock) || 0),
                      state.settings.currencySymbol
                    )}
                  </strong>
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeQuickAdd}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {editingProduct ? 'Save Changes' : 'Save Product'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
