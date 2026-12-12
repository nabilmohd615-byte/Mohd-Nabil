import React, { useMemo } from 'react';
import { Download, Upload } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { downloadFile } from '../utils/download';
import { formatCurrency, productsToCsv, validateErpBackup } from '../utils/erpLogic';

export function ReportsView() {
  const { state, kpis, restoreBackup, notify } = useErp();
  const sym = state.settings.currencySymbol;

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        category: string;
        itemType: 'raw_material' | 'finished_good';
        skus: number;
        units: number;
        costValue: number;
        sellValue: number;
      }
    >();
    for (const p of state.products) {
      const existing = map.get(p.category) || {
        category: p.category,
        itemType: p.itemType,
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
    return Array.from(map.values()).sort((a, b) => b.costValue - a.costValue);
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

  const productionTotals = useMemo(() => {
    let batches = 0;
    let totalProduced = 0;
    let totalRawUsed = 0;
    let totalScrap = 0;
    for (const b of state.productionBatches || []) {
      batches += 1;
      totalProduced += b.producedQty;
      totalRawUsed += b.rawUsedQty;
      totalScrap += b.wastageKg;
    }
    return {
      batches,
      totalProduced,
      totalRawUsed: Math.round(totalRawUsed * 10) / 10,
      totalScrap: Math.round(totalScrap * 10) / 10,
    };
  }, [state.productionBatches]);

  const handleExportInvoicesCsv = () => {
    const headers = ['DeliveryNote', 'Date', 'Buyer', 'Subtotal', 'Discount', 'Total', 'Cost', 'Profit', 'Paid', 'Due', 'Status', 'DispatchStatus'];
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
        inv.dispatchStatus,
      ].join(',')
    );
    downloadFile('\uFEFF' + [headers.join(','), ...rows].join('\n'), 'arabian-glory-sales-pnl.csv', 'text/csv;charset=utf-8;');
    notify('Exported SAR sales & profit report to CSV', 'success');
  };

  const handleExportJsonBackup = () => {
    const json = JSON.stringify(state, null, 2);
    downloadFile(
      json,
      `arabian-glory-erp-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    notify('Full factory ERP backup exported (JSON)', 'success');
  };

  const handleExportCatalogCsv = () => {
    const csv = '\uFEFF' + productsToCsv(state.products);
    downloadFile(csv, 'arabian-glory-catalog-backup.csv', 'text/csv;charset=utf-8;');
    notify('Catalog CSV backup exported', 'success');
  };

  const handleRestoreJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!validateErpBackup(parsed)) {
          notify('Invalid Operix Factory backup JSON file.', 'error');
          return;
        }
        restoreBackup(parsed);
      } catch {
        notify('Could not parse JSON backup file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* P&L & Production Overview */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
              Factory Profit &amp; Loss, Production &amp; Valuation
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Calculated from SAR dispatch invoices, polymer cost of goods, and molding output
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleExportInvoicesCsv}
              className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Sales P&amp;L CSV
            </button>
            <button
              type="button"
              onClick={handleExportJsonBackup}
              className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-teal-300" />
              Export JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-3.5 sm:p-4 rounded-xl bg-white/75 border border-slate-200/80">
            <div className="text-[11px] sm:text-xs text-slate-500">Dispatch Revenue</div>
            <div className="font-display font-bold text-lg sm:text-xl text-slate-900 tabular-nums mt-1">
              {formatCurrency(kpis.totalRevenue, sym)}
            </div>
          </div>
          <div className="p-3.5 sm:p-4 rounded-xl bg-white/75 border border-slate-200/80">
            <div className="text-[11px] sm:text-xs text-slate-500">Dispatched COGS</div>
            <div className="font-display font-bold text-lg sm:text-xl text-slate-900 tabular-nums mt-1">
              {formatCurrency(kpis.totalCostOfGoodsSold, sym)}
            </div>
          </div>
          <div className="p-3.5 sm:p-4 rounded-xl bg-white/75 border border-slate-200/80">
            <div className="text-[11px] sm:text-xs text-slate-500">
              Gross Profit ({kpis.grossMarginPercent}%)
            </div>
            <div className="font-display font-bold text-lg sm:text-xl text-teal-700 tabular-nums mt-1">
              {formatCurrency(kpis.grossProfit, sym)}
            </div>
          </div>
          <div className="p-3.5 sm:p-4 rounded-xl bg-white/75 border border-slate-200/80">
            <div className="text-[11px] sm:text-xs text-slate-500">Molding · Wastage</div>
            <div className="font-display font-bold text-base sm:text-xl text-[#16324f] tabular-nums mt-1">
              {productionTotals.totalProduced.toLocaleString()} u · {productionTotals.totalScrap} Kg
            </div>
          </div>
        </div>
      </div>

      {/* Category Valuation & Top Selling */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 sm:gap-6">
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200/75">
            <h3 className="font-display font-semibold text-base text-slate-900">
              Stock Valuation by Category (Raw vs. Finished)
            </h3>
          </div>

          <div className="md:hidden divide-y divide-slate-200/70">
            {categoryBreakdown.map((cat) => (
              <div key={cat.category} className="p-4 flex items-center justify-between gap-3 bg-white/40">
                <div className="min-w-0">
                  <div className="font-medium text-sm text-slate-900 truncate">{cat.category}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {cat.itemType === 'raw_material' ? 'Raw Material' : 'Finished Good'} · {cat.skus} SKUs · {cat.units.toLocaleString()} u
                  </div>
                </div>
                <div className="text-right font-mono-num shrink-0">
                  <div className="text-xs font-semibold text-slate-900">
                    {cat.sellValue > 0 ? formatCurrency(cat.sellValue, sym) : 'Internal Resin'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Cost: {formatCurrency(cat.costValue, sym)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                  <th className="text-left font-medium px-5 py-3">Category · Type</th>
                  <th className="text-right font-medium px-3 py-3">Stock Qty</th>
                  <th className="text-right font-medium px-3 py-3">Cost Value</th>
                  <th className="text-right font-medium px-5 py-3">Selling Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {categoryBreakdown.map((cat) => (
                  <tr key={cat.category} className="hover:bg-white/60">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{cat.category}</div>
                      <div className="text-xs text-slate-500">
                        {cat.itemType === 'raw_material' ? 'Raw Material' : 'Finished Good'} · {cat.skus} SKUs
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num text-slate-700 whitespace-nowrap">
                      {cat.units.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num text-slate-600 whitespace-nowrap">
                      {formatCurrency(cat.costValue, sym)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                      {cat.sellValue > 0 ? formatCurrency(cat.sellValue, sym) : 'Internal Resin'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200/75">
            <h3 className="font-display font-semibold text-base text-slate-900">
              Top Dispatched Plastic Products (SAR Margin)
            </h3>
          </div>
          {topSellingProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Issue delivery notes to view finished product dispatch revenue and margin.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-200/70">
                {topSellingProducts.map((item) => (
                  <div key={item.sku} className="p-4 flex items-center justify-between gap-3 bg-white/40">
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-slate-900 truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono-num mt-0.5">
                        {item.sku} · Dispatched: {item.qtySold}
                      </div>
                    </div>
                    <div className="text-right font-mono-num shrink-0">
                      <div className="text-xs font-semibold text-slate-900">
                        {formatCurrency(item.revenue, sym)}
                      </div>
                      <div className="text-[11px] font-semibold text-teal-700">
                        +{formatCurrency(item.profit, sym)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                      <th className="text-left font-medium px-5 py-3">Finished Product</th>
                      <th className="text-right font-medium px-3 py-3">Dispatched</th>
                      <th className="text-right font-medium px-3 py-3">Revenue</th>
                      <th className="text-right font-medium px-5 py-3">Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60">
                    {topSellingProducts.map((item) => (
                      <tr key={item.sku} className="hover:bg-white/60">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900">{item.name}</div>
                          <div className="text-xs text-slate-500 font-mono-num">{item.sku}</div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-slate-700 whitespace-nowrap">
                          {item.qtySold}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-slate-900 font-medium whitespace-nowrap">
                          {formatCurrency(item.revenue, sym)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono-num font-semibold text-teal-700 whitespace-nowrap">
                          {formatCurrency(item.profit, sym)}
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

      {/* One-Click Backup & Restore Card */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900">
              One-Click Factory Data Backup &amp; Restore
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Download complete JSON snapshots (products, batches, audit ledger, SAR invoices, contacts) or restore any time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleExportJsonBackup}
              className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-teal-300" />
              Export Full Backup
            </button>
            <button
              type="button"
              onClick={handleExportCatalogCsv}
              className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Catalog CSV
            </button>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Upload className="w-4 h-4 text-teal-700 shrink-0" />
            <span>Restore Factory Snapshot from JSON Backup</span>
          </div>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreJson}
            aria-label="Restore JSON factory backup"
            className="w-full sm:w-auto text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-medium file:bg-white file:text-slate-700 hover:file:bg-slate-100"
          />
        </div>
      </div>
    </div>
  );
}
