import React, { useMemo, useState } from 'react';
import { Eye, FilePlus2, Plus, Printer, Trash2, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Invoice } from '../types/erp';
import { formatCurrency } from '../utils/erpLogic';

interface DraftLine {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export function AccountingView() {
  const { state, kpis, globalSearch, createInvoice } = useErp();
  const sym = state.settings.currencySymbol;

  const customers = state.parties.filter((p) => p.type === 'customer');
  const availableProducts = state.products.filter((p) => p.currentStock > 0);

  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [lines, setLines] = useState<DraftLine[]>(() => {
    const first = availableProducts[0];
    return first ? [{ productId: first.id, quantity: 1, unitPrice: first.sellingPrice }] : [];
  });
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');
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
    const fallback = availableProducts[0] || state.products[0];
    if (!fallback) return;
    setLines((prev) => [
      ...prev,
      { productId: fallback.id, quantity: 1, unitPrice: fallback.sellingPrice },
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
        note,
      });
      setDiscount('0');
      setPaidAmount('');
      setNote('');
      setViewingInvoice(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create invoice.');
    }
  };

  const filteredInvoices = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return state.invoices;
    return state.invoices.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.status.toLowerCase().includes(q)
    );
  }, [globalSearch, state.invoices]);

  return (
    <div className="space-y-6">
      {/* P&L Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Total Sales Revenue</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-slate-900 tabular-nums mt-1">
            {formatCurrency(kpis.totalRevenue, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Cost of Goods Sold</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-slate-900 tabular-nums mt-1">
            {formatCurrency(kpis.totalCostOfGoodsSold, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Gross Profit ({kpis.grossMarginPercent}%)</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-teal-700 tabular-nums mt-1">
            {formatCurrency(kpis.grossProfit, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Receivables Due (Paona)</div>
          <div className="font-display font-bold text-xl sm:text-2xl text-amber-700 tabular-nums mt-1">
            {formatCurrency(kpis.totalReceivables, sym)}
          </div>
        </div>
      </div>

      {/* Invoice Builder + History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmitInvoice}
          className="xl:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Create Sales Invoice
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatically deducts inventory & updates customer ledger
              </p>
            </div>
            <FilePlus2 className="w-5 h-5 text-indigo-600" />
          </div>

          {error && (
            <div role="alert" className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="inv-customer" className="block text-xs font-medium text-slate-700 mb-1">
              Customer
            </label>
            <select
              id="inv-customer"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
              <span className="text-xs font-medium text-slate-700">Line Items</span>
              <button
                type="button"
                onClick={handleAddLine}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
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
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Line ${idx + 1} product`}
                      value={line.productId}
                      onChange={(e) => handleUpdateLine(idx, { productId: e.target.value })}
                      className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                    >
                      {state.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (Avail: {p.currentStock})
                        </option>
                      ))}
                    </select>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(idx)}
                        aria-label={`Remove line ${idx + 1}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 items-center">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">Qty</label>
                      <input
                        type="number"
                        min="1"
                        max={prod?.currentStock || 9999}
                        value={line.quantity}
                        onChange={(e) =>
                          handleUpdateLine(idx, { quantity: Number(e.target.value) || 0 })
                        }
                        className="w-full h-8 px-2 rounded-lg border border-slate-200 text-xs font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Unit Price ({sym})
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(e) =>
                          handleUpdateLine(idx, { unitPrice: Number(e.target.value) || 0 })
                        }
                        className="w-full h-8 px-2 rounded-lg border border-slate-200 text-xs font-mono-num"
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
              <label htmlFor="inv-discount" className="block text-xs font-medium text-slate-700 mb-1">
                Discount ({sym})
              </label>
              <input
                id="inv-discount"
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="inv-paid" className="text-xs font-medium text-slate-700">
                  Paid Amount ({sym})
                </label>
                <button
                  type="button"
                  onClick={() => setPaidAmount('0')}
                  className="text-[11px] text-indigo-600 hover:underline"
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
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label htmlFor="inv-note" className="block text-xs font-medium text-slate-700 mb-1">
              Invoice Note
            </label>
            <input
              id="inv-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Payment terms or delivery details"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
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
              <span>Due Balance (Paona)</span>
              <span className="font-mono-num font-semibold text-amber-700">
                {formatCurrency(dueAmount, sym)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-xs transition-colors cursor-pointer"
          >
            Issue Invoice & Deduct Stock
          </button>
        </form>

        {/* Invoices Table */}
        <div className="xl:col-span-7 glass-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/75 flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Invoices & Billing Ledger
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {filteredInvoices.length} invoices recorded
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                  <th className="text-left font-medium px-6 py-3">Invoice</th>
                  <th className="text-left font-medium px-4 py-3">Customer</th>
                  <th className="text-right font-medium px-4 py-3">Total</th>
                  <th className="text-right font-medium px-4 py-3">Profit</th>
                  <th className="text-right font-medium px-4 py-3">Due</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-6 py-3">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-white/70 transition-colors">
                    <td className="px-6 py-3.5 whitespace-nowrap">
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
                    <td className="px-4 py-3.5 text-slate-800">{inv.customerName}</td>
                    <td className="px-4 py-3.5 text-right font-mono-num font-medium text-slate-900">
                      {formatCurrency(inv.totalAmount, sym)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-num text-teal-700">
                      {formatCurrency(inv.profitMargin, sym)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-num text-amber-700">
                      {formatCurrency(inv.dueAmount, sym)}
                    </td>
                    <td className="px-4 py-3.5">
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
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setViewingInvoice(inv)}
                        aria-label={`View ${inv.invoiceNumber}`}
                        className="p-2 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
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

      {/* Printable Invoice Receipt Modal */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setViewingInvoice(null)}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs no-print"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-preview-title"
            className="relative z-10 w-full max-w-xl rounded-2xl bg-white p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="font-display font-bold text-xl text-slate-900" id="invoice-preview-title">
                  {state.settings.companyName}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Invoice <span className="font-mono-num font-semibold">{viewingInvoice.invoiceNumber}</span> ·{' '}
                  {new Date(viewingInvoice.createdAt).toLocaleString('en-US')}
                </div>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setViewingInvoice(null)}
                  aria-label="Close invoice preview"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="text-sm">
              <div className="text-xs text-slate-500">Billed To</div>
              <div className="font-semibold text-slate-900">{viewingInvoice.customerName}</div>
            </div>

            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="text-left py-2 font-medium">Item</th>
                  <th className="text-right py-2 font-medium">Qty</th>
                  <th className="text-right py-2 font-medium">Price</th>
                  <th className="text-right py-2 font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewingInvoice.items.map((item, i) => (
                  <tr key={i}>
                    <td className="py-2.5 text-slate-800">{item.productName}</td>
                    <td className="py-2.5 text-right font-mono-num">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-2.5 text-right font-mono-num">
                      {formatCurrency(item.unitPrice, sym)}
                    </td>
                    <td className="py-2.5 text-right font-mono-num font-medium">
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
