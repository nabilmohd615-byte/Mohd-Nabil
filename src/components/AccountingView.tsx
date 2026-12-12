import React, { useDeferredValue, useMemo, useState } from 'react';
import { Eye, FilePlus2, Plus, Printer, Trash2, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { DispatchStatus, Invoice, ShiftType } from '../types/erp';
import { formatCurrency } from '../utils/erpLogic';

interface DraftLine {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export function AccountingView() {
  const { state, kpis, globalSearch, createInvoice, updateInvoiceDispatchStatus } = useErp();
  const deferredSearch = useDeferredValue(globalSearch);
  const sym = state.settings.currencySymbol;

  const customers = state.parties.filter((p) => p.type === 'customer');
  const finishedAvailable = state.products.filter(
    (p) => p.itemType === 'finished_good' && p.currentStock > 0
  );
  const fallbackAvailable = state.products.filter((p) => p.currentStock > 0);
  const selectableProducts =
    finishedAvailable.length > 0 ? finishedAvailable : fallbackAvailable;

  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [lines, setLines] = useState<DraftLine[]>(() => {
    const first = selectableProducts[0];
    return first ? [{ productId: first.id, quantity: 10, unitPrice: first.sellingPrice }] : [];
  });
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');
  const [dispatchStatus, setDispatchStatus] = useState<DispatchStatus>('dispatched');
  const [shift, setShift] = useState<ShiftType>('Morning');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);

  const subtotal = useMemo(
    () =>
      lines.reduce(
        (sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0),
        0
      ),
    [lines]
  );

  const totalCost = useMemo(
    () =>
      lines.reduce((sum, l) => {
        const prod = state.products.find((p) => p.id === l.productId);
        return sum + (Number(l.quantity) || 0) * (prod?.costPrice || 0);
      }, 0),
    [lines, state.products]
  );

  const netDiscount = Math.max(0, Math.min(subtotal, Number(discount) || 0));
  const totalAmount = Math.max(0, subtotal - netDiscount);
  const effectivePaid =
    paidAmount === '' ? totalAmount : Math.max(0, Math.min(totalAmount, Number(paidAmount) || 0));
  const dueAmount = Math.max(0, totalAmount - effectivePaid);
  const estProfit = totalAmount - totalCost;

  const handleAddLine = () => {
    const fallback = selectableProducts[0] || state.products[0];
    if (!fallback) return;
    setLines((prev) => [
      ...prev,
      { productId: fallback.id, quantity: 10, unitPrice: fallback.sellingPrice },
    ]);
  };

  const handleUpdateLine = (idx: number, patch: Partial<DraftLine>) => {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        if (patch.productId && patch.productId !== l.productId) {
          const prod = state.products.find((p) => p.id === patch.productId);
          return {
            productId: patch.productId,
            quantity: l.quantity,
            unitPrice: prod ? prod.sellingPrice : l.unitPrice,
          };
        }
        return { ...l, ...patch };
      })
    );
  };

  const handleRemoveLine = (idx: number) => {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmitInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const created = createInvoice({
        customerId,
        items: lines,
        discount: netDiscount,
        paidAmount: effectivePaid,
        dispatchStatus,
        shift,
        note,
      });
      setDiscount('0');
      setPaidAmount('');
      setNote('');
      setViewingInvoice(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue delivery note / invoice.');
    }
  };

  const filteredInvoices = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return state.invoices;
    return state.invoices.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.status.toLowerCase().includes(q) ||
        inv.dispatchStatus.toLowerCase().includes(q)
    );
  }, [deferredSearch, state.invoices]);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* P&L & Dispatch Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-panel rounded-2xl p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-slate-500">Dispatch Revenue</div>
          <div className="font-display font-bold text-lg sm:text-2xl text-slate-900 tabular-nums mt-1">
            {formatCurrency(kpis.totalRevenue, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-slate-500">Dispatched COGS</div>
          <div className="font-display font-bold text-lg sm:text-2xl text-slate-900 tabular-nums mt-1">
            {formatCurrency(kpis.totalCostOfGoodsSold, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-slate-500">
            Gross Profit ({kpis.grossMarginPercent}%)
          </div>
          <div className="font-display font-bold text-lg sm:text-2xl text-teal-700 tabular-nums mt-1">
            {formatCurrency(kpis.grossProfit, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-slate-500">Pending Dispatch</div>
          <div className="font-display font-bold text-lg sm:text-2xl text-amber-700 tabular-nums mt-1">
            {kpis.pendingDispatchCount} ({formatCurrency(kpis.pendingDispatchValue, sym)})
          </div>
        </div>
      </div>

      {/* Delivery Note / Invoice Builder + History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 items-start">
        <form
          onSubmit={handleSubmitInvoice}
          className="xl:col-span-5 glass-panel rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-slate-900">
                Create Delivery Note / SAR Invoice
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Deducts Finished Goods stock &amp; updates buyer ledger
              </p>
            </div>
            <FilePlus2 className="w-5 h-5 text-[#16324f] shrink-0" />
          </div>

          {error && (
            <div role="alert" className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="inv-customer" className="block text-xs font-medium text-slate-700 mb-1">
              Buyer / Distributor
            </label>
            <select
              id="inv-customer"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">Finished Goods Items</span>
              <button
                type="button"
                onClick={handleAddLine}
                className="min-h-[34px] px-2 inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </button>
            </div>

            {lines.map((line, idx) => {
              const prod = state.products.find((p) => p.id === line.productId);
              return (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-white/80 border border-slate-200/80 space-y-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <select
                      aria-label={`Line ${idx + 1} product`}
                      value={line.productId}
                      onChange={(e) => handleUpdateLine(idx, { productId: e.target.value })}
                      className="flex-1 min-w-0 w-full h-10 sm:h-9 px-2.5 rounded-lg border border-slate-200 text-base sm:text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                    >
                      {state.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.moldNo ? `(${p.moldNo})` : ''} · Avail: {p.currentStock} {p.unit}
                        </option>
                      ))}
                    </select>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(idx)}
                        aria-label={`Remove line ${idx + 1}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 items-center">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">Qty</label>
                      <input
                        type="number"
                        min="1"
                        max={prod?.currentStock || 99999}
                        value={line.quantity}
                        onChange={(e) =>
                          handleUpdateLine(idx, { quantity: Number(e.target.value) || 0 })
                        }
                        className="w-full h-9 sm:h-8 px-2 rounded-lg border border-slate-200 text-base sm:text-xs font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Price ({sym.trim()})
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(e) =>
                          handleUpdateLine(idx, { unitPrice: Number(e.target.value) || 0 })
                        }
                        className="w-full h-9 sm:h-8 px-2 rounded-lg border border-slate-200 text-base sm:text-xs font-mono-num"
                      />
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-500 mb-0.5">Line Total</span>
                      <span className="text-xs font-mono-num font-semibold text-slate-900">
                        {formatCurrency(line.quantity * line.unitPrice, sym)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-dispatch-status" className="block text-xs font-medium text-slate-700 mb-1">
                Dispatch Status
              </label>
              <select
                id="inv-dispatch-status"
                value={dispatchStatus}
                onChange={(e) => setDispatchStatus(e.target.value as DispatchStatus)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
              >
                <option value="pending">Pending Loading</option>
                <option value="dispatched">Dispatched</option>
                <option value="delivered">Delivered</option>
              </select>
            </div>
            <div>
              <label htmlFor="inv-shift" className="block text-xs font-medium text-slate-700 mb-1">
                Dispatch Shift
              </label>
              <select
                id="inv-shift"
                value={shift}
                onChange={(e) => setShift(e.target.value as ShiftType)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
              >
                <option value="Morning">Morning</option>
                <option value="Night">Night</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-discount" className="block text-xs font-medium text-slate-700 mb-1">
                Discount ({sym.trim()})
              </label>
              <input
                id="inv-discount"
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="inv-paid" className="text-xs font-medium text-slate-700">
                  Paid ({sym.trim()})
                </label>
                <button
                  type="button"
                  onClick={() => setPaidAmount('0')}
                  className="text-[11px] text-teal-700 hover:underline cursor-pointer"
                >
                  Credit (Due)
                </button>
              </div>
              <input
                id="inv-paid"
                type="number"
                min="0"
                step="0.01"
                value={paidAmount}
                placeholder={totalAmount.toFixed(2)}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label htmlFor="inv-note" className="block text-xs font-medium text-slate-700 mb-1">
              Truck / Delivery Note Details
            </label>
            <input
              id="inv-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Gate pass, truck plate, or 30-day credit terms"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Net Total</span>
              <span className="font-mono-num font-bold text-slate-900">
                {formatCurrency(totalAmount, sym)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Estimated Profit</span>
              <span className="font-mono-num font-semibold text-teal-700">
                {formatCurrency(estProfit, sym)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Buyer Balance Due</span>
              <span className="font-mono-num font-semibold text-amber-700">
                {formatCurrency(dueAmount, sym)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-11 sm:h-10 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-sm font-medium shadow-xs transition-colors cursor-pointer"
          >
            Issue Delivery Note &amp; Deduct Stock
          </button>
        </form>

        {/* Dispatch & Invoices Table / Cards */}
        <div className="xl:col-span-7 glass-panel rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200/75 flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Delivery Notes &amp; SAR Billing Ledger
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {filteredInvoices.length} dispatch orders &amp; invoices recorded
              </p>
            </div>
          </div>

          {/* Mobile Delivery Note Cards */}
          <div className="md:hidden divide-y divide-slate-200/70">
            {filteredInvoices.map((inv) => (
              <div key={inv.id} className="p-4 space-y-2.5 bg-white/40">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-semibold text-sm text-slate-900">
                        {inv.invoiceNumber}
                      </span>
                      <span
                        className={`text-[11px] font-semibold capitalize ${
                          inv.status === 'paid'
                            ? 'text-teal-700'
                            : inv.status === 'partial'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        · {inv.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-700 truncate mt-0.5">{inv.customerName}</div>
                  </div>
                  <div className="text-right font-mono-num shrink-0">
                    <div className="text-sm font-semibold text-slate-900">
                      {formatCurrency(inv.totalAmount, sym)}
                    </div>
                    {inv.dueAmount > 0 && (
                      <div className="text-[11px] text-amber-700">
                        Due: {formatCurrency(inv.dueAmount, sym)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <select
                    aria-label={`Dispatch status for ${inv.invoiceNumber}`}
                    value={inv.dispatchStatus || 'delivered'}
                    onChange={(e) =>
                      updateInvoiceDispatchStatus(inv.id, e.target.value as DispatchStatus)
                    }
                    className={`h-9 px-2.5 rounded-xl border text-xs font-medium bg-white cursor-pointer ${
                      inv.dispatchStatus === 'delivered'
                        ? 'border-teal-200 text-teal-800'
                        : inv.dispatchStatus === 'dispatched'
                          ? 'border-sky-200 text-[#16324f]'
                          : 'border-amber-200 text-amber-800'
                    }`}
                  >
                    <option value="pending">Pending</option>
                    <option value="dispatched">Dispatched</option>
                    <option value="delivered">Delivered</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setViewingInvoice(inv)}
                    aria-label={`View ${inv.invoiceNumber}`}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-medium"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Preview / Print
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
                  <th className="text-left font-medium px-4 lg:px-5 py-3">Delivery Note</th>
                  <th className="text-left font-medium px-3 py-3">Buyer</th>
                  <th className="text-right font-medium px-3 py-3">Total · Due</th>
                  <th className="text-left font-medium px-3 py-3">Payment</th>
                  <th className="text-left font-medium px-3 py-3">Dispatch</th>
                  <th className="text-right font-medium px-4 lg:px-5 py-3">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-white/70 transition-colors">
                    <td className="px-4 lg:px-5 py-3 whitespace-nowrap">
                      <div className="font-mono-num font-semibold text-slate-900">
                        {inv.invoiceNumber}
                      </div>
                      <div className="text-xs text-slate-500 font-mono-num">
                        {new Date(inv.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-800 max-w-[160px] truncate">{inv.customerName}</td>
                    <td className="px-3 py-3 text-right font-mono-num whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {formatCurrency(inv.totalAmount, sym)}
                      </div>
                      {inv.dueAmount > 0 && (
                        <div className="text-[11px] text-amber-700">
                          Due: {formatCurrency(inv.dueAmount, sym)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`text-xs font-medium capitalize ${
                          inv.status === 'paid'
                            ? 'text-teal-700'
                            : inv.status === 'partial'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={`Dispatch status for ${inv.invoiceNumber}`}
                        value={inv.dispatchStatus || 'delivered'}
                        onChange={(e) =>
                          updateInvoiceDispatchStatus(inv.id, e.target.value as DispatchStatus)
                        }
                        className={`h-8 px-2 rounded-lg border text-xs font-medium bg-white cursor-pointer ${
                          inv.dispatchStatus === 'delivered'
                            ? 'border-teal-200 text-teal-800'
                            : inv.dispatchStatus === 'dispatched'
                              ? 'border-sky-200 text-[#16324f]'
                              : 'border-amber-200 text-amber-800'
                        }`}
                      >
                        <option value="pending">Pending</option>
                        <option value="dispatched">Dispatched</option>
                        <option value="delivered">Delivered</option>
                      </select>
                    </td>
                    <td className="px-4 lg:px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setViewingInvoice(inv)}
                        aria-label={`View ${inv.invoiceNumber}`}
                        className="p-2 rounded-lg text-slate-500 hover:text-[#16324f] hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Printable Delivery Note / Invoice Modal */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div
            onClick={() => setViewingInvoice(null)}
            className="fixed inset-0 bg-slate-900/45 no-print"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-preview-title"
            className="relative z-10 w-full max-w-xl rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-8 shadow-2xl border border-slate-200 space-y-5 max-h-[88dvh] overflow-y-auto pb-safe"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="min-w-0">
                <div className="font-display font-bold text-lg sm:text-xl text-slate-900 truncate" id="invoice-preview-title">
                  {state.settings.companyName}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Delivery Note / Invoice{' '}
                  <span className="font-mono-num font-semibold">{viewingInvoice.invoiceNumber}</span> ·{' '}
                  {new Date(viewingInvoice.createdAt).toLocaleString('en-US')}
                </div>
              </div>
              <div className="flex items-center gap-1.5 no-print shrink-0">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setViewingInvoice(null)}
                  aria-label="Close delivery note preview"
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <div>
                <div className="text-xs text-slate-500">Buyer / Distributor</div>
                <div className="font-semibold text-slate-900">{viewingInvoice.customerName}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">Dispatch Status</div>
                <div className="font-medium capitalize text-teal-700">
                  {viewingInvoice.dispatchStatus}
                </div>
              </div>
            </div>

            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="text-left py-2 font-medium">Plastic Product</th>
                  <th className="text-right py-2 font-medium">Qty</th>
                  <th className="text-right py-2 font-medium">Price</th>
                  <th className="text-right py-2 font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewingInvoice.items.map((item, i) => (
                  <tr key={i}>
                    <td className="py-2.5 text-slate-800">{item.productName}</td>
                    <td className="py-2.5 text-right font-mono-num whitespace-nowrap">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-2.5 text-right font-mono-num whitespace-nowrap">
                      {formatCurrency(item.unitPrice, sym)}
                    </td>
                    <td className="py-2.5 text-right font-mono-num font-medium whitespace-nowrap">
                      {formatCurrency(item.lineTotal, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono-num">{formatCurrency(viewingInvoice.subtotal, sym)}</span>
              </div>
              {viewingInvoice.discount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className="font-mono-num">-{formatCurrency(viewingInvoice.discount, sym)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 text-base">
                <span>Total Amount</span>
                <span className="font-mono-num">{formatCurrency(viewingInvoice.totalAmount, sym)}</span>
              </div>
              <div className="flex justify-between text-teal-700">
                <span>Paid</span>
                <span className="font-mono-num">{formatCurrency(viewingInvoice.paidAmount, sym)}</span>
              </div>
              <div className="flex justify-between text-amber-700 font-semibold">
                <span>Balance Due</span>
                <span className="font-mono-num">{formatCurrency(viewingInvoice.dueAmount, sym)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
