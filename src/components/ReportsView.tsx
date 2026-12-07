import { useMemo } from 'react';
import { Download } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { downloadFile } from '../utils/download';
import { formatCurrency } from '../utils/erpLogic';

export function ReportsView() {
  const { state, kpis, notify } = useErp();
  const sym = state.settings.currencySymbol;

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { category: string; skus: number; units: number; costValue: number; sellValue: number }
    >();
    for (const p of state.products) {
      const existing = map.get(p.category) || {
        category: p.category,
        skus: 0,
        units: 0,
        costValue: 0,
        sellValue: 0,
      };
      existing.skus += 1;
      existing.units += Math.max(0, p.currentStock);
      existing.costValue += Math.max(0, p.currentStock) * p.costPrice;
      existing.sellValue += Math.max(0, p.currentStock) * p.sellingPrice;
      map.set(p.category, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.sellValue - a.sellValue);
  }, [state.products]);

  const topSellingProducts = useMemo(() => {
    const map = new Map<
      string,
      { name: string; sku: string; qtySold: number; revenue: number; profit: number }
    >();
    for (const inv of state.invoices) {
      for (const item of inv.items) {
        const cur = map.get(item.productId) || {
          name: item.productName,
          sku: item.sku,
          qtySold: 0,
          revenue: 0,
          profit: 0,
        };
        cur.qtySold += item.quantity;
        cur.revenue += item.lineTotal;
        cur.profit += item.lineProfit;
        map.set(item.productId, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [state.invoices]);

  const handleExportInvoicesCsv = () => {
    const headers = ['InvoiceNumber', 'Date', 'Customer', 'Subtotal', 'Discount', 'Total', 'Cost', 'Profit', 'Paid', 'Due', 'Status'];
    const rows = state.invoices.map((inv) =>
      [
        inv.invoiceNumber,
        inv.createdAt,
        `"${inv.customerName.replace(/"/g, '""')}"`,
        inv.subtotal,
        inv.discount,
        inv.totalAmount,
        inv.totalCost,
        inv.profitMargin,
        inv.paidAmount,
        inv.dueAmount,
        inv.status,
      ].join(',')
    );
    downloadFile('\uFEFF' + [headers.join(','), ...rows].join('\n'), 'operix-invoices-report.csv', 'text/csv;charset=utf-8;');
    notify('Exported invoices P&L report to CSV', 'success');
  };

  return (
    <div className="space-y-6">
      {/* P&L Overview */}
      <div className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900">
              Profit & Loss and Valuation Summary
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Calculated directly from invoice selling totals vs. product cost price (COGS)
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportInvoicesCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Sales P&L CSV
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white/75 border border-slate-200/80">
            <div className="text-xs text-slate-500">Gross Sales Revenue</div>
            <div className="font-display font-bold text-xl text-slate-900 tabular-nums mt-1">
              {formatCurrency(kpis.totalRevenue, sym)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white/75 border border-slate-200/80">
            <div className="text-xs text-slate-500">Cost of Sold Goods</div>
            <div className="font-display font-bold text-xl text-slate-900 tabular-nums mt-1">
              {formatCurrency(kpis.totalCostOfGoodsSold, sym)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white/75 border border-slate-200/80">
            <div className="text-xs text-slate-500">Realized Gross Profit</div>
            <div className="font-display font-bold text-xl text-teal-700 tabular-nums mt-1">
              {formatCurrency(kpis.grossProfit, sym)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white/75 border border-slate-200/80">
            <div className="text-xs text-slate-500">Unsold Stock Profit Potential</div>
            <div className="font-display font-bold text-xl text-indigo-700 tabular-nums mt-1">
              {formatCurrency(kpis.potentialProfitValue, sym)}
            </div>
          </div>
        </div>
      </div>

      {/* Category Valuation & Top Selling */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/75">
            <h3 className="font-display font-semibold text-base text-slate-900">
              Inventory Valuation by Category
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                  <th className="text-left font-medium px-6 py-3">Category</th>
                  <th className="text-right font-medium px-4 py-3">Units</th>
                  <th className="text-right font-medium px-4 py-3">Cost Value</th>
                  <th className="text-right font-medium px-6 py-3">Selling Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {categoryBreakdown.map((cat) => (
                  <tr key={cat.category} className="hover:bg-white/60">
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900">{cat.category}</div>
                      <div className="text-xs text-slate-500">{cat.skus} SKUs</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-700">
                      {cat.units}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-600">
                      {formatCurrency(cat.costValue, sym)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono-num font-semibold text-slate-900">
                      {formatCurrency(cat.sellValue, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/75">
            <h3 className="font-display font-semibold text-base text-slate-900">
              Top Performing Products (Sales & Margin)
            </h3>
          </div>
          {topSellingProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Issue invoices to view product sales and profit performance.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                    <th className="text-left font-medium px-6 py-3">Product</th>
                    <th className="text-right font-medium px-4 py-3">Sold</th>
                    <th className="text-right font-medium px-4 py-3">Revenue</th>
                    <th className="text-right font-medium px-6 py-3">Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {topSellingProducts.map((item) => (
                    <tr key={item.sku} className="hover:bg-white/60">
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500 font-mono-num">{item.sku}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-slate-700">
                        {item.qtySold}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-slate-900 font-medium">
                        {formatCurrency(item.revenue, sym)}
                      </td>
                      <td className="px-6 py-3 text-right font-mono-num font-semibold text-teal-700">
                        {formatCurrency(item.profit, sym)}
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
