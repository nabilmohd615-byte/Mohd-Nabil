import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  SlidersHorizontal,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { MovementCategoryTag, ShiftType, StockMovementType } from '../types/erp';
import { downloadFile } from '../utils/download';
import { formatCurrency } from '../utils/erpLogic';

function toLocalDateTimeInput(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function getMovementTagLabel(tag: MovementCategoryTag, type: StockMovementType): string {
  switch (tag) {
    case 'grn':
      return 'GRN Inward';
    case 'production_consume':
      return 'Production Use';
    case 'production_output':
      return 'Molding Output';
    case 'dispatch':
      return 'Dispatch Out';
    case 'scrap':
      return 'Scrap / Reject';
    default:
      return type === 'in' ? 'Stock In' : type === 'out' ? 'Stock Out' : 'Adjustment';
  }
}

export function InventoryView() {
  const { state, kpis, globalSearch, recordStockMovement, notify } = useErp();
  const sym = state.settings.currencySymbol;
  const deferredSearch = useDeferredValue(globalSearch);

  const [movType, setMovType] = useState<StockMovementType>('in');
  const [productId, setProductId] = useState(state.products[0]?.id || '');
  const [quantity, setQuantity] = useState('100');
  const [adjustDirection, setAdjustDirection] = useState<'deduct' | 'add'>('deduct');
  const [unitCost, setUnitCost] = useState('');
  const [partyId, setPartyId] = useState('');
  const [shift, setShift] = useState<ShiftType>('Morning');
  const [batchNo, setBatchNo] = useState('');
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
      setError('Select an item first.');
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

    const categoryTag: MovementCategoryTag =
      movType === 'in'
        ? 'grn'
        : movType === 'out'
          ? 'dispatch'
          : adjustDirection === 'deduct'
            ? 'scrap'
            : 'adjustment';

    try {
      recordStockMovement({
        productId: selectedProduct.id,
        type: movType,
        categoryTag,
        shift,
        batchNo: batchNo.trim(),
        quantityDelta: delta,
        unitCost: unitCost ? Number(unitCost) : selectedProduct.costPrice,
        partyId: partyId || undefined,
        referenceNote:
          referenceNote.trim() ||
          (movType === 'in'
            ? 'Raw Material GRN / Stock Inward'
            : movType === 'out'
              ? 'Factory Dispatch / Stock Out'
              : adjustDirection === 'deduct'
                ? 'Rejected molding / Damaged scrap'
                : 'Recycled scrap / Stock audit correction'),
        timestamp: dateTime ? new Date(dateTime).toISOString() : new Date().toISOString(),
      });
      setQuantity('10');
      setBatchNo('');
      setReferenceNote('');
      setDateTime(toLocalDateTimeInput());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record stock movement.');
    }
  };

  const filteredMovements = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return state.stockMovements.filter((m) => {
      if (logFilter !== 'all' && m.type !== logFilter) return false;
      if (!q) return true;
      return (
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        (m.moldNo && m.moldNo.toLowerCase().includes(q)) ||
        (m.batchNo && m.batchNo.toLowerCase().includes(q)) ||
        m.referenceNote.toLowerCase().includes(q) ||
        (m.partyName && m.partyName.toLowerCase().includes(q))
      );
    });
  }, [deferredSearch, logFilter, state.stockMovements]);

  const handleExportLogsCsv = () => {
    const headers = ['Timestamp', 'Shift', 'BatchOrRefNo', 'SKU', 'MoldNo', 'Item', 'Tag', 'Delta', 'Previous', 'NewBalance', 'Value', 'Reference'];
    const rows = filteredMovements.map((m) =>
      [
        m.timestamp,
        m.shift,
        m.batchNo,
        m.sku,
        m.moldNo,
        `"${m.productName.replace(/"/g, '""')}"`,
        m.categoryTag,
        m.quantityDelta,
        m.previousStock,
        m.newStock,
        m.totalValue,
        `"${m.referenceNote.replace(/"/g, '""')}"`,
      ].join(',')
    );
    downloadFile('\uFEFF' + [headers.join(','), ...rows].join('\n'), 'arabian-glory-stock-ledger.csv', 'text/csv;charset=utf-8;');
    notify('Exported factory stock audit ledger to CSV', 'success');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Factory Valuation Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Raw Materials on Hand</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-teal-700 tabular-nums mt-1">
            {kpis.rawMaterialKg.toLocaleString()} Kg ({kpis.rawMaterialTons} T)
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Finished Plastic Units</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-slate-900 tabular-nums mt-1">
            {kpis.finishedGoodsUnits.toLocaleString()} Units
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Total Inventory Cost Value</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-[#16324f] tabular-nums mt-1">
            {formatCurrency(kpis.costValuation, sym)}
          </div>
        </div>
      </div>

      {/* Record Movement Form + Audit Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-4 glass-panel rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="font-display font-bold text-base text-slate-900">
              Factory Stock Control
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Raw Material Inward (GRN), Dispatch, or Scrap &amp; Molding Rejections
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'in', label: 'GRN In' },
                { id: 'out', label: 'Dispatch' },
                { id: 'adjustment', label: 'Scrap / Adj' },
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
                className={`min-h-[38px] py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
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
              Material / Finished Item
            </label>
            <select
              id="mov-product"
              value={selectedProduct?.id || ''}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.itemType === 'raw_material' ? 'RAW' : 'FIN'}] {p.name} ({p.currentStock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          {movType === 'adjustment' && (
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Adjustment / Scrap Type
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustDirection('deduct')}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-medium transition-colors ${
                    adjustDirection === 'deduct'
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Deduct (Rejected / Scrap)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustDirection('add')}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-medium transition-colors ${
                    adjustDirection === 'add'
                      ? 'border-teal-300 bg-teal-50 text-teal-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Add (Recycled / Found)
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
                min="0.01"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>

            <div>
              <label htmlFor="mov-cost" className="block text-xs font-medium text-slate-700 mb-1">
                Unit Cost ({sym.trim()})
              </label>
              <input
                id="mov-cost"
                type="number"
                min="0"
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mov-shift" className="block text-xs font-medium text-slate-700 mb-1">
                Shift
              </label>
              <select
                id="mov-shift"
                value={shift}
                onChange={(e) => setShift(e.target.value as ShiftType)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
              >
                <option value="Morning">Morning</option>
                <option value="Night">Night</option>
              </select>
            </div>
            <div>
              <label htmlFor="mov-batch" className="block text-xs font-medium text-slate-700 mb-1">
                GRN / Batch No
              </label>
              <input
                id="mov-batch"
                type="text"
                value={batchNo}
                onChange={(e) => setBatchNo(e.target.value)}
                placeholder="GRN-409"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num"
              />
            </div>
          </div>

          {movType !== 'adjustment' && (
            <div>
              <label htmlFor="mov-party" className="block text-xs font-medium text-slate-700 mb-1">
                {movType === 'in' ? 'Raw Material Supplier' : 'Buyer / Distributor'}
              </label>
              <select
                id="mov-party"
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
              >
                <option value="">Internal / Direct Factory Entry</option>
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
              Date &amp; Time
            </label>
            <input
              id="mov-datetime"
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm sm:text-xs font-mono-num"
            />
          </div>

          <div>
            <label htmlFor="mov-note" className="block text-xs font-medium text-slate-700 mb-1">
              Reference / QC Note
            </label>
            <input
              id="mov-note"
              type="text"
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
              placeholder="e.g., SABIC Lot #782, Rejected short-shot pieces"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
            />
          </div>

          <button
            type="submit"
            className={`w-full h-11 rounded-xl text-white text-sm font-medium shadow-xs transition-colors cursor-pointer ${
              movType === 'in'
                ? 'bg-teal-600 hover:bg-teal-700'
                : movType === 'out'
                  ? 'bg-[#16324f] hover:bg-[#0f243a]'
                  : 'bg-slate-800 hover:bg-slate-900'
            }`}
          >
            {movType === 'in'
              ? 'Record GRN Inward'
              : movType === 'out'
                ? 'Record Stock Out'
                : 'Log Scrap / Adjustment'}
          </button>
        </form>

        {/* Complete Audit Trail (Mobile Cards + Laptop Table) */}
        <div className="xl:col-span-8 glass-panel rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200/75 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Complete Stock Audit Trail
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Date, Time, Shift, Batch / GRN Reference &amp; Updated Stock Balance
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'in', label: 'Inward' },
                    { id: 'out', label: 'Outward' },
                    { id: 'adjustment', label: 'Scrap / Adj' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLogFilter(t.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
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
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </div>
          </div>

          {filteredMovements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No stock movements match the current filter.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-200/70">
                {filteredMovements.map((mov) => (
                  <div key={mov.id} className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {mov.productName}
                        </div>
                        <div className="text-xs text-slate-500 font-mono-num truncate">
                          {mov.sku}
                          {mov.batchNo ? ` · ${mov.batchNo}` : ''}
                          {mov.moldNo ? ` · ${mov.moldNo}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono-num font-bold text-sm ${
                            mov.quantityDelta > 0 ? 'text-teal-700' : 'text-rose-700'
                          }`}
                        >
                          {mov.quantityDelta > 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-500">
                          Bal: <strong className="text-slate-800">{mov.newStock}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span>
                        {mov.type === 'in' && (
                          <span className="inline-flex items-center gap-1 font-medium text-teal-700">
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            {getMovementTagLabel(mov.categoryTag, mov.type)}
                          </span>
                        )}
                        {mov.type === 'out' && (
                          <span className="inline-flex items-center gap-1 font-medium text-[#16324f]">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            {getMovementTagLabel(mov.categoryTag, mov.type)}
                          </span>
                        )}
                        {mov.type === 'adjustment' && (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            {getMovementTagLabel(mov.categoryTag, mov.type)}
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] font-mono-num text-slate-500">
                        {mov.shift} ·{' '}
                        {new Date(mov.timestamp).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {mov.referenceNote && (
                      <div className="text-xs text-slate-600 truncate">{mov.referenceNote}</div>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                      <th className="text-left font-medium px-4 py-3">Date · Shift</th>
                      <th className="text-left font-medium px-3 py-3">Item · Batch / Mold</th>
                      <th className="text-left font-medium px-3 py-3">Activity</th>
                      <th className="text-right font-medium px-3 py-3">Change</th>
                      <th className="text-right font-medium px-3 py-3">Balance</th>
                      <th className="text-left font-medium px-4 py-3 hidden 2xl:table-cell">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60">
                    {filteredMovements.map((mov) => (
                      <tr key={mov.id} className="hover:bg-white/70 transition-colors">
                        <td className="px-4 py-3 text-xs font-mono-num text-slate-500 whitespace-nowrap">
                          <div className="text-slate-800 font-medium">
                            {new Date(mov.timestamp).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                          <div className="text-slate-400">{mov.shift} Shift</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-slate-900">{mov.productName}</div>
                          <div className="text-xs text-slate-500 font-mono-num">
                            {mov.sku}
                            {mov.batchNo ? ` · ${mov.batchNo}` : ''}
                            {mov.moldNo ? ` · ${mov.moldNo}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {mov.type === 'in' && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                              {getMovementTagLabel(mov.categoryTag, mov.type)}
                            </span>
                          )}
                          {mov.type === 'out' && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16324f]">
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              {getMovementTagLabel(mov.categoryTag, mov.type)}
                            </span>
                          )}
                          {mov.type === 'adjustment' && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              {getMovementTagLabel(mov.categoryTag, mov.type)}
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                            mov.quantityDelta > 0 ? 'text-teal-700' : 'text-rose-700'
                          }`}
                        >
                          {mov.quantityDelta > 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-xs text-slate-600 whitespace-nowrap">
                          {mov.previousStock} → <strong className="text-slate-900">{mov.newStock}</strong>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate hidden 2xl:table-cell">
                          {mov.referenceNote}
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
    </div>
  );
}
