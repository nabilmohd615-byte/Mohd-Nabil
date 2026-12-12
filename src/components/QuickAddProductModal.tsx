import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, Save, X } from 'lucide-react';
import { EMPTY_PRODUCT_DRAFT, useErp } from '../context/ErpContext';
import type { ProductDraft, ProductType, WeightUnit } from '../types/erp';
import { formatCurrency } from '../utils/erpLogic';

const RAW_UNITS = ['Kg', 'Ton', 'Bag', 'Roll', 'Drum'];
const FINISHED_UNITS = ['Pcs', 'Dozen', 'Bundle', 'Carton', 'Set'];
const CATEGORY_SUGGESTIONS = [
  'Resin & Granules',
  'Color & Additives',
  'Packaging Supplies',
  'Molded Crates',
  'Containers & Cans',
  'Furniture',
  'Pipes & Conduits',
  'Household Containers',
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
        moldNo: editingProduct.moldNo || '',
        name: editingProduct.name,
        itemType: editingProduct.itemType,
        category: editingProduct.category,
        materialGrade: editingProduct.materialGrade || '',
        brand: editingProduct.brand || 'Arabian Glory',
        unitWeight: String(editingProduct.unitWeight ?? ''),
        weightUnit: editingProduct.weightUnit || 'g',
        unit: editingProduct.unit,
        costPrice: String(editingProduct.costPrice),
        sellingPrice: String(editingProduct.sellingPrice),
        currentStock: String(editingProduct.currentStock),
        reorderLevel: String(editingProduct.reorderLevel),
      });
    } else if (
      productDraft &&
      (productDraft.name.trim() || productDraft.sku.trim() || productDraft.moldNo.trim() || productDraft.costPrice)
    ) {
      setForm({ ...EMPTY_PRODUCT_DRAFT, ...productDraft });
      setDraftRestored(true);
    } else {
      setDraftRestored(false);
      setForm({
        ...EMPTY_PRODUCT_DRAFT,
        sku: `FG-${106 + state.products.length}`,
        moldNo: `MLD-${106 + state.products.length}`,
      });
    }
  }, [editingProduct, isQuickAddOpen, productDraft, state.products.length]);

  const handleFieldChange = <K extends keyof ProductDraft>(field: K, value: ProductDraft[K]) => {
    const next = { ...form, [field]: value };
    setForm(next);
    if (!editingProduct) {
      saveProductDraft(next);
    }
  };

  const handleTypeSwitch = (itemType: ProductType) => {
    const next: ProductDraft = {
      ...form,
      itemType,
      category:
        itemType === 'raw_material'
          ? form.category === 'Molded Crates'
            ? 'Resin & Granules'
            : form.category
          : form.category === 'Resin & Granules'
            ? 'Molded Crates'
            : form.category,
      unit: itemType === 'raw_material' ? 'Kg' : 'Pcs',
      weightUnit: itemType === 'raw_material' ? 'kg' : 'g',
      sku:
        !editingProduct && (!form.sku || form.sku.startsWith('FG-') || form.sku.startsWith('RM-'))
          ? `${itemType === 'raw_material' ? 'RM' : 'FG'}-${106 + state.products.length}`
          : form.sku,
    };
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
      sku: `FG-${106 + state.products.length}`,
      moldNo: `MLD-${106 + state.products.length}`,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sku = form.sku.trim();
    const name = form.name.trim();
    const moldNo = form.moldNo.trim();
    const category =
      form.category.trim() ||
      (form.itemType === 'raw_material' ? 'Resin & Granules' : 'Molded Crates');
    const materialGrade = form.materialGrade.trim() || 'Standard Polymer';
    const brand = form.brand.trim() || 'Arabian Glory';
    const unitWeight = Number(form.unitWeight || 0);
    const costPrice = Number(form.costPrice);
    const sellingPrice = Number(form.sellingPrice || 0);
    const currentStock = Number(form.currentStock || 0);
    const reorderLevel = Number(form.reorderLevel || 0);

    if (!sku) {
      setError('Item Code / SKU is required.');
      return;
    }
    if (!name) {
      setError('Item Name is required.');
      return;
    }
    if (!Number.isFinite(unitWeight) || unitWeight < 0) {
      setError('Enter a valid Unit Weight.');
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
      setError('Minimum Reorder Level must be zero or positive.');
      return;
    }

    saveProduct(
      {
        sku,
        moldNo,
        name,
        itemType: form.itemType,
        category,
        materialGrade,
        brand,
        unitWeight,
        weightUnit: form.weightUnit,
        unit: form.unit || (form.itemType === 'raw_material' ? 'Kg' : 'Pcs'),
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
  const unitChoices = form.itemType === 'raw_material' ? RAW_UNITS : FINISHED_UNITS;

  return (
    <AnimatePresence>
      {isQuickAddOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 no-print">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={closeQuickAdd}
            className="fixed inset-0 bg-slate-900/40"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-product-modal-title"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200/80">
              <div className="min-w-0">
                <h2
                  id="quick-product-modal-title"
                  className="font-display font-bold text-base sm:text-lg text-slate-900 truncate"
                >
                  {editingProduct ? 'Edit Factory Catalog Item' : 'Quick Entry — Factory Item'}
                </h2>
                {!editingProduct && (
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {draftRestored
                      ? 'Draft restored from auto-save'
                      : 'Raw Materials & Finished Plastic Goods auto-save while typing'}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {!editingProduct && (form.name || form.costPrice || form.sellingPrice) && (
                  <button
                    type="button"
                    onClick={handleDiscardDraft}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Discard Draft</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeQuickAdd}
                  aria-label="Close item modal"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 max-h-[82dvh] overflow-y-auto pb-safe">
              {error && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
                >
                  {error}
                </div>
              )}

              {/* Item Type Selector */}
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Item Classification
                </span>
                <div className="grid grid-cols-2 gap-1.5 sm:gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleTypeSwitch('finished_good')}
                    className={`min-h-[40px] py-2 px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      form.itemType === 'finished_good'
                        ? 'bg-[#16324f] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="sm:hidden">Finished Good</span>
                    <span className="hidden sm:inline">Finished Plastic Good (Crates, Cans...)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTypeSwitch('raw_material')}
                    className={`min-h-[40px] py-2 px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      form.itemType === 'raw_material'
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="sm:hidden">Raw Material</span>
                    <span className="hidden sm:inline">Raw Material (HDPE, PP Granules...)</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 sm:gap-4">
                <div>
                  <label htmlFor="prod-sku" className="block text-xs font-medium text-slate-700 mb-1">
                    Item Code / SKU *
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    value={form.sku}
                    onChange={(e) => handleFieldChange('sku', e.target.value)}
                    placeholder="FG-CRT-106"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="prod-mold" className="block text-xs font-medium text-slate-700 mb-1">
                    Mold No {form.itemType === 'finished_good' ? '(Finished)' : '(Optional)'}
                  </label>
                  <input
                    id="prod-mold"
                    type="text"
                    value={form.moldNo}
                    onChange={(e) => handleFieldChange('moldNo', e.target.value)}
                    placeholder={form.itemType === 'raw_material' ? 'N/A' : 'MLD-204'}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="prod-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Item Name *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    placeholder={
                      form.itemType === 'raw_material'
                        ? 'e.g., HDPE Blow Molding Granules'
                        : 'e.g., Heavy-Duty Plastic Crate 40L'
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 sm:gap-4">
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
                    placeholder="Molded Crates"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                  />
                  <datalist id="operix-category-list">
                    {CATEGORY_SUGGESTIONS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="prod-grade" className="block text-xs font-medium text-slate-700 mb-1">
                    Material Grade / Color
                  </label>
                  <input
                    id="prod-grade"
                    type="text"
                    value={form.materialGrade}
                    onChange={(e) => handleFieldChange('materialGrade', e.target.value)}
                    placeholder="HDPE Virgin / Blue"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                  />
                </div>

                <div>
                  <label htmlFor="prod-weight" className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Weight
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="prod-weight"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.unitWeight}
                      onChange={(e) => handleFieldChange('unitWeight', e.target.value)}
                      placeholder="950"
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                    />
                    <select
                      aria-label="Weight Unit"
                      value={form.weightUnit}
                      onChange={(e) => handleFieldChange('weightUnit', e.target.value as WeightUnit)}
                      className="h-10 px-2 rounded-xl border border-slate-200 bg-white text-sm sm:text-xs font-medium"
                    >
                      <option value="g">g</option>
                      <option value="kg">kg</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="prod-unit" className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Type
                  </label>
                  <select
                    id="prod-unit"
                    value={form.unit}
                    onChange={(e) => handleFieldChange('unit', e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                  >
                    {Array.from(new Set([...unitChoices, form.unit].filter(Boolean))).map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
                <div>
                  <label htmlFor="prod-cost" className="block text-xs font-medium text-slate-700 mb-1">
                    Cost Price ({state.settings.currencySymbol.trim()})
                  </label>
                  <input
                    id="prod-cost"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.costPrice}
                    onChange={(e) => handleFieldChange('costPrice', e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                  />
                </div>

                <div>
                  <label htmlFor="prod-sell" className="block text-xs font-medium text-slate-700 mb-1">
                    Selling Price ({state.settings.currencySymbol.trim()})
                  </label>
                  <input
                    id="prod-sell"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.sellingPrice}
                    onChange={(e) => handleFieldChange('sellingPrice', e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                  />
                </div>

                <div>
                  <label htmlFor="prod-stock" className="block text-xs font-medium text-slate-700 mb-1">
                    Current Stock ({form.unit})
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    step="any"
                    min="0"
                    value={form.currentStock}
                    onChange={(e) => handleFieldChange('currentStock', e.target.value)}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                  />
                </div>

                <div>
                  <label htmlFor="prod-reorder" className="block text-xs font-medium text-slate-700 mb-1">
                    Min Reorder Level
                  </label>
                  <input
                    id="prod-reorder"
                    type="number"
                    step="any"
                    min="0"
                    value={form.reorderLevel}
                    onChange={(e) => handleFieldChange('reorderLevel', e.target.value)}
                    placeholder="50"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                <span className="text-slate-600">
                  {form.itemType === 'raw_material' ? 'Resin Stock Value:' : 'Unit Margin:'}{' '}
                  <strong className="font-mono-num text-slate-900">
                    {form.itemType === 'raw_material'
                      ? formatCurrency(costNum * (Number(form.currentStock) || 0), state.settings.currencySymbol)
                      : `${formatCurrency(marginValue, state.settings.currencySymbol)} (${marginPct}%)`}
                  </strong>
                </span>
                <span className="text-slate-600">
                  Valuation at Cost:{' '}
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
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-sm font-medium shadow-sm transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {editingProduct ? 'Save Changes' : 'Save Item'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
