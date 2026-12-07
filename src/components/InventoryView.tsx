import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  SlidersHorizontal,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { StockMovementType } from '../types/erp';
import { downloadFile } from '../utils/download';
import { formatCurrency } from '../utils/erpLogic';

function toLocalDateTimeInput(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function InventoryView() {
  const { state, kpis, globalSearch, recordStockMovement, notify } = useErp();
  const sym = state.settings.currencySymbol;

  const [movType, setMovType] = useState<StockMovementType>('in');
  const [productId, setProductId] = useState(state.products[0]?.id || '');
  const [quantity, setQuantity] = useState('10');
  const [adjustDirection, setAdjustDirection] = useState<'deduct' | 'add'>('deduct');
  const [unitCost, setUnitCost] = useState('');
  const [partyId, setPartyId] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [dateTime, setDateTime] = useState(toLocalDateTimeInput());
  const [error, setError] = useState('');

  const [logFilter, setLogFilter] = useState<'all' | StockMovementType>('all');

  const selectedProduct = state.products.find((p) => p.id === productId) || state.products[0];
  const suppliers = state.parties.filter((p) => p.type === 'supplier');
  const customers = state.parties.filter((p) => p.type === 'customer');

  useEffect(() => {
    if (selectedProduct) {
      setUnitCost(String(selectedProduct.costPrice));
    }
  }, [selectedProduct?.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedProduct) {
      setError('Select a product first.');
      return;
    }
    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    const delta =
      movType === 'in'
        ? qtyNum
        : movType === 'out'
          ? -qtyNum
          : adjustDirection === 'deduct'
            ? -qtyNum
            : qtyNum;

    try {
      recordStockMovement({
        productId: selectedProduct.id,
        type: movType,
        quantityDelta: delta,
        unitCost: unitCost ? Number(unitCost) : selectedProduct.costPrice,
        partyId: partyId || undefined,
        referenceNote:
          referenceNote.trim() ||
          (movType === 'in'
            ? 'Purchase / Restock'
            : movType === 'out'
              ? 'Dispatch / Stock Out'
              : 'Damaged / Stock Correction'),
        timestamp: dateTime ? new Date(dateTime).toISOString() : new Date().toISOString(),
      });
      setQuantity('1');
      setReferenceNote('');
      setDateTime(toLocalDateTimeInput());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record stock movement.');
    }
  };

  const filteredMovements = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.stockMovements.filter((m) => {
      if (logFilter !== 'all' && m.type !== logFilter) return false;
      if (!q) return true;
      return (
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.referenceNote.toLowerCase().includes(q) ||
        (m.partyName && m.partyName.toLowerCase().includes(q))
      );
    });
  }, [globalSearch, logFilter, state.stockMovements]);

  const handleExportLogsCsv = () => {
    const headers = ['Timestamp', 'SKU', 'Product', 'Type', 'Delta', 'Previous', 'NewBalance', 'Value', 'Reference'];
    const rows = filteredMovements.map((m) =>
      [
        m.timestamp,
        m.sku,
        `"${m.productName.replace(/"/g, '""')}"`,
        m.type,
        m.quantityDelta,
        m.previousStock,
        m.newStock,
        m.totalValue,
        `"${m.referenceNote.replace(/"/g, '""')}"`,
      ].join(',')
    );
    downloadFile('\uFEFF' + [headers.join(','), ...rows].join('\n'), 'operix-stock-movements.csv', 'text/csv;charset=utf-8;');
    notify('Exported stock audit log to CSV', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Valuation Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Total Units on Hand</div>
          <div className="font-display font-bold text-2xl text-slate-900 tabular-nums mt-1">
            {kpis.totalUnits.toLocaleString()}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Total Stock Value (Cost)</div>
          <div className="font-display font-bold text-2xl text-slate-900 tabular-nums mt-1">
            {formatCurrency(kpis.costValuation, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Total Stock Value (Selling)</div>
          <div className="font-display font-bold text-2xl text-teal-700 tabular-nums mt-1">
            {formatCurrency(kpis.sellingValuation, sym)}
          </div>
        </div>
      </div>

      {/* Record Movement Form + Audit Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-4 glass-panel rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="font-display font-bold text-base text-slate-900">
              Record Stock Movement
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Stock In, Stock Out, or Damaged/Lost Adjustments
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'in', label: 'Stock In' },
                { id: 'out', label: 'Stock Out' },
                { id: 'adjustment', label: 'Adjust' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMovType(tab.id);
                  setPartyId('');
                  setError('');
                }}
                className={`py-2 px-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  movType === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="mov-product" className="block text-xs font-medium text-slate-700 mb-1">
              Product
            </label>
            <select
              id="mov-product"
              value={selectedProduct?.id || ''}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.currentStock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          {movType === 'adjustment' && (
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Adjustment Direction
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustDirection('deduct')}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors ${
                    adjustDirection === 'deduct'
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Deduct (Damaged/Lost)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustDirection('add')}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors ${
                    adjustDirection === 'add'
                      ? 'border-teal-300 bg-teal-50 text-teal-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Add (Found/Correction)
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mov-qty" className="block text-xs font-medium text-slate-700 mb-1">
                Quantity ({selectedProduct?.unit || 'Units'})
              </label>
              <input
                id="mov-qty"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div>
              <label htmlFor="mov-cost" className="block text-xs font-medium text-slate-700 mb-1">
                Unit Cost ({sym})
              </label>
              <input
                id="mov-cost"
                type="number"
                min="0"
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {movType !== 'adjustment' && (
            <div>
              <label htmlFor="mov-party" className="block text-xs font-medium text-slate-700 mb-1">
                {movType === 'in' ? 'Supplier (optional)' : 'Customer (optional)'}
              </label>
              <select
                id="mov-party"
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="">None / Direct Counter</option>
                {(movType === 'in' ? suppliers : customers).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="mov-datetime" className="block text-xs font-medium text-slate-700 mb-1">
              Date & Time
            </label>
            <input
              id="mov-datetime"
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label htmlFor="mov-note" className="block text-xs font-medium text-slate-700 mb-1">
              Reference Note
            </label>
            <input
              id="mov-note"
              type="text"
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
              placeholder="e.g., PO-2104, Challan #88, Damaged box"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <button
            type="submit"
            className={`w-full h-10 rounded-xl text-white text-sm font-medium shadow-xs transition-colors cursor-pointer ${
              movType === 'in'
                ? 'bg-teal-600 hover:bg-teal-700'
                : movType === 'out'
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : 'bg-slate-800 hover:bg-slate-900'
            }`}
          >
            {movType === 'in'
              ? 'Record Stock In'
              : movType === 'out'
                ? 'Record Stock Out'
                : 'Apply Stock Adjustment'}
          </button>
        </form>

        {/* Audit Log */}
        <div className="xl:col-span-8 glass-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/75 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Stock Movement Audit Log
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every stock change with before/after balance tracking
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'in', label: 'In' },
                    { id: 'out', label: 'Out' },
                    { id: 'adjustment', label: 'Adjust' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLogFilter(t.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      logFilter === t.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleExportLogsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </div>
          </div>

          {filteredMovements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No stock movements recorded for the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                    <th className="text-left font-medium px-6 py-3">Date & Time</th>
                    <th className="text-left font-medium px-4 py-3">Product</th>
                    <th className="text-left font-medium px-4 py-3">Type</th>
                    <th className="text-right font-medium px-4 py-3">Change</th>
                    <th className="text-right font-medium px-4 py-3">Balance</th>
                    <th className="text-left font-medium px-6 py-3">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {filteredMovements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-white/70 transition-colors">
                      <td className="px-6 py-3 text-xs font-mono-num text-slate-500 whitespace-nowrap">
                        {new Date(mov.timestamp).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{mov.productName}</div>
                        <div className="text-xs text-slate-500 font-mono-num">{mov.sku}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {mov.type === 'in' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            Stock In
                          </span>
                        )}
                        {mov.type === 'out' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            Stock Out
                          </span>
                        )}
                        {mov.type === 'adjustment' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            Adjustment
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono-num font-semibold ${
                          mov.quantityDelta > 0 ? 'text-teal-700' : 'text-rose-700'
                        }`}
                      >
                        {mov.quantityDelta > 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-xs text-slate-600 whitespace-nowrap">
                        {mov.previousStock} → <strong className="text-slate-900">{mov.newStock}</strong>
                      </td>
                      <td className="px-6 py-3 text-xs text-slate-600 max-w-xs truncate">
                        {mov.referenceNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
