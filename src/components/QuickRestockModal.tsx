import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PackagePlus, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { ShiftType } from '../types/erp';
import { formatCurrency } from '../utils/erpLogic';

export function QuickRestockModal() {
  const {
    quickRestockProductId,
    setQuickRestockProductId,
    state,
    recordStockMovement,
  } = useErp();

  const product = state.products.find((p) => p.id === quickRestockProductId) ?? null;
  const suppliers = state.parties.filter((p) => p.type === 'supplier');

  const [qty, setQty] = useState('100');
  const [unitCost, setUnitCost] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [shift, setShift] = useState<ShiftType>('Morning');
  const [batchNo, setBatchNo] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (product) {
      const suggested = Math.max(25, product.reorderLevel * 2 - product.currentStock);
      setQty(String(suggested));
      setUnitCost(String(product.costPrice));
      setSupplierId(suppliers[0]?.id || '');
      setShift('Morning');
      setBatchNo(`GRN-${Date.now().toString().slice(-4)}`);
      setNote(
        product.itemType === 'raw_material'
          ? `Raw Material GRN Inward (${product.sku})`
          : `Urgent Replenishment (${product.sku})`
      );
      setError('');
    }
  }, [product, suppliers.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    const numQty = Number(qty);
    const numCost = Number(unitCost);
    if (!Number.isFinite(numQty) || numQty <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (!Number.isFinite(numCost) || numCost < 0) {
      setError('Enter a valid unit cost.');
      return;
    }
    try {
      recordStockMovement({
        productId: product.id,
        type: 'in',
        categoryTag: product.itemType === 'raw_material' ? 'grn' : 'production_output',
        shift,
        batchNo: batchNo.trim(),
        quantityDelta: numQty,
        unitCost: numCost,
        partyId: product.itemType === 'raw_material' && supplierId ? supplierId : undefined,
        referenceNote: note,
      });
      setQuickRestockProductId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to restock.');
    }
  };

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setQuickRestockProductId(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-restock-title"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-2xl bg-white/95 backdrop-blur-xl border border-white shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80">
              <div>
                <h2 id="quick-restock-title" className="font-display font-bold text-base text-slate-900">
                  {product.itemType === 'raw_material' ? 'Raw Material GRN Inward' : 'Quick Restock / Replenish'}
                </h2>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {product.name} · On hand: {product.currentStock} {product.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickRestockProductId(null)}
                aria-label="Close restock modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div role="alert" className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="restock-qty" className="block text-xs font-medium text-slate-700 mb-1">
                    Quantity ({product.unit})
                  </label>
                  <input
                    id="restock-qty"
                    type="number"
                    min="0.01"
                    step="any"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="restock-cost" className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Cost ({state.settings.currencySymbol.trim()})
                  </label>
                  <input
                    id="restock-cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="restock-shift" className="block text-xs font-medium text-slate-700 mb-1">
                    Shift
                  </label>
                  <select
                    id="restock-shift"
                    value={shift}
                    onChange={(e) => setShift(e.target.value as ShiftType)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="restock-batch" className="block text-xs font-medium text-slate-700 mb-1">
                    GRN / Batch No
                  </label>
                  <input
                    id="restock-batch"
                    type="text"
                    value={batchNo}
                    onChange={(e) => setBatchNo(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
              </div>

              {product.itemType === 'raw_material' && (
                <div>
                  <label htmlFor="restock-supplier" className="block text-xs font-medium text-slate-700 mb-1">
                    Supplier (records payable)
                  </label>
                  <select
                    id="restock-supplier"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                  >
                    <option value="">Direct Purchase / No Supplier Ledger</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="restock-note" className="block text-xs font-medium text-slate-700 mb-1">
                  Reference Note
                </label>
                <input
                  id="restock-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                />
              </div>

              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-teal-50/70 border border-teal-200/70 text-xs text-teal-900">
                <span>Total Value</span>
                <strong className="font-mono-num">
                  {formatCurrency((Number(qty) || 0) * (Number(unitCost) || 0), state.settings.currencySymbol)}
                </strong>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setQuickRestockProductId(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium shadow-sm transition-colors cursor-pointer"
                >
                  <PackagePlus className="w-4 h-4" />
                  Confirm Stock Entry
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
