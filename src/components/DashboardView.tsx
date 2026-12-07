import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ChevronDown,
  DollarSign,
  EyeOff,
  FilePlus2,
  Package,
  PackagePlus,
  TrendingUp,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  buildDailyActivitySeries,
  formatCurrency,
  getStockStatus,
  getStockStatusLabel,
} from '../utils/erpLogic';
import { OPERIX_BANNER_SRC } from './OperixLogo';

export function DashboardView() {
  const {
    state,
    kpis,
    setActiveSection,
    setQuickRestockProductId,
    updateSettings,
  } = useErp();

  const [chartDays, setChartDays] = useState<7 | 14>(7);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [hoveredStockIdx, setHoveredStockIdx] = useState<number | null>(null);
  const [bannerImgError, setBannerImgError] = useState(false);

  const sym = state.settings.currencySymbol;

  const activitySeries = useMemo(
    () => buildDailyActivitySeries(state, chartDays),
    [state, chartDays]
  );

  const lowStockItems = useMemo(
    () =>
      state.products
        .filter((p) => getStockStatus(p) !== 'in_stock')
        .sort((a, b) => a.currentStock - b.currentStock),
    [state.products]
  );

  const maxFinancialVal = useMemo(() => {
    let max = 100;
    for (const d of activitySeries) {
      if (d.sales > max) max = d.sales;
      if (d.purchases > max) max = d.purchases;
    }
    return max * 1.15;
  }, [activitySeries]);

  const maxStockUnits = useMemo(() => {
    let max = 10;
    for (const d of activitySeries) {
      if (d.stockInUnits > max) max = d.stockInUnits;
      if (d.stockOutUnits > max) max = d.stockOutUnits;
    }
    return max * 1.15;
  }, [activitySeries]);

  const kpiCards = [
    {
      label: 'Total Products',
      value: String(kpis.totalProducts),
      sub: `${kpis.totalUnits.toLocaleString()} total units in stock`,
      icon: Package,
      accent: 'text-indigo-600 bg-indigo-50',
      onClick: () => setActiveSection('products'),
    },
    {
      label: 'Inventory Valuation',
      value: formatCurrency(kpis.costValuation, sym),
      sub: `Selling Value: ${formatCurrency(kpis.sellingValuation, sym)}`,
      icon: Boxes,
      accent: 'text-slate-700 bg-slate-100',
      onClick: () => setActiveSection('reports'),
    },
    {
      label: 'Low Stock Alerts',
      value: String(kpis.lowStockCount),
      sub:
        kpis.outOfStockCount > 0
          ? `${kpis.outOfStockCount} out of stock · Needs restock`
          : kpis.lowStockCount > 0
            ? 'Items at or below reorder level'
            : 'All items healthy above threshold',
      icon: AlertTriangle,
      accent:
        kpis.lowStockCount > 0
          ? 'text-amber-600 bg-amber-50'
          : 'text-teal-600 bg-teal-50',
      onClick: () => setActiveSection('inventory'),
    },
    {
      label: "Today's Sales",
      value: formatCurrency(kpis.todaySales, sym),
      sub: `Total invoiced revenue: ${formatCurrency(kpis.totalRevenue, sym)}`,
      icon: ArrowUpRight,
      accent: 'text-teal-600 bg-teal-50',
      onClick: () => setActiveSection('accounting'),
    },
    {
      label: "Today's Purchases",
      value: formatCurrency(kpis.todayPurchases, sym),
      sub: `Payables due: ${formatCurrency(kpis.totalPayables, sym)}`,
      icon: ArrowDownLeft,
      accent: 'text-indigo-600 bg-indigo-50',
      onClick: () => setActiveSection('parties'),
    },
    {
      label: 'Net Profit & Balance',
      value: formatCurrency(kpis.grossProfit, sym),
      sub: `${kpis.grossMarginPercent}% gross margin · Net ${formatCurrency(kpis.netBalance, sym)}`,
      icon: TrendingUp,
      accent:
        kpis.grossProfit >= 0
          ? 'text-teal-600 bg-teal-50'
          : 'text-rose-600 bg-rose-50',
      onClick: () => setActiveSection('reports'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1st Landing Page Corporate Banner */}
      {state.settings.showLandingBanner ? (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Operix Overview Banner"
          className="glass-panel rounded-2xl overflow-hidden relative"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-6 sm:p-7 flex flex-col justify-between gap-5 relative z-10">
              <div className="space-y-2">
                <p className="text-xs font-medium text-indigo-700 tracking-wide">
                  {state.settings.companyName} · Enterprise Operations
                </p>
                <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-slate-900 text-balance">
                  Inventory, Stock Control & Accounting in One Platform
                </h2>
                <p className="text-sm text-slate-600 max-w-xl leading-relaxed">
                  Track product margins, log instant stock movements, issue invoices with automatic stock deduction, and settle customer & supplier ledgers.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveSection('accounting')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4" />
                  Create Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('inventory')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-800 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Boxes className="w-4 h-4 text-teal-600" />
                  Stock In / Out
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ showLandingBanner: false })}
                  aria-label="Hide landing banner"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100/70 transition-colors ml-auto"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  Hide Banner
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[190px] sm:min-h-[220px] bg-gradient-to-br from-slate-100 to-rose-50/40 overflow-hidden border-t lg:border-t-0 lg:border-l border-slate-200/70">
              {!bannerImgError ? (
                <img
                  src={OPERIX_BANNER_SRC}
                  alt="Operix Corporate Banner — One Platform, Endless Possibilities"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerImgError(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 text-center">
                  <div className="font-display font-bold text-2xl text-[#7f1d3a]">
                    OPERIX ENTERPRISE
                  </div>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-transparent pointer-events-none" />
            </div>
          </div>
        </motion.section>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => updateSettings({ showLandingBanner: true })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-surface text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            Show Operix Banner
          </button>
        </div>
      )}

      {/* KPI Summary Grid */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpiCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <motion.button
              key={card.label}
              type="button"
              onClick={card.onClick}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: index * 0.03 }}
              className="glass-panel rounded-2xl p-5 text-left hover:-translate-y-0.5 hover:shadow-md transition-all duration-150 group cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-500">{card.label}</div>
                  <div className="font-display font-bold text-2xl text-slate-900 mt-1.5 tabular-nums truncate">
                    {card.value}
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="text-xs text-slate-500 mt-3 truncate font-mono-num">
                {card.sub}
              </div>
            </motion.button>
          );
        })}
      </section>

      {/* Interactive Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Sales vs. Purchases Chart */}
        <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Sales vs. Purchases
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily invoiced sales compared with stock purchase costs
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl">
              {([7, 14] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setChartDays(days)}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    chartDays === days
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {days} Days
                </button>
              ))}
            </div>
          </div>

          <div className="relative h-56 flex items-end gap-2 pt-6 pb-2 border-b border-slate-200/80">
            {activitySeries.map((day, idx) => {
              const salesH = Math.max(4, Math.round((day.sales / maxFinancialVal) * 100));
              const purchH = Math.max(4, Math.round((day.purchases / maxFinancialVal) * 100));
              const isHovered = hoveredBarIdx === idx;
              return (
                <div
                  key={day.dateKey}
                  onMouseEnter={() => setHoveredBarIdx(idx)}
                  onMouseLeave={() => setHoveredBarIdx(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-mono-num whitespace-nowrap shadow-lg pointer-events-none">
                      <div>{day.label}</div>
                      <div className="text-indigo-300">Sales: {formatCurrency(day.sales, sym)}</div>
                      <div className="text-teal-300">Purch: {formatCurrency(day.purchases, sym)}</div>
                    </div>
                  )}
                  <div className="w-full h-full flex items-end justify-center gap-1 px-0.5">
                    <div
                      style={{ height: `${day.sales > 0 ? salesH : 2}%` }}
                      className="w-1/2 max-w-[18px] rounded-t-md bg-indigo-600/90 group-hover:bg-indigo-600 transition-all duration-200"
                    />
                    <div
                      style={{ height: `${day.purchases > 0 ? purchH : 2}%` }}
                      className="w-1/2 max-w-[18px] rounded-t-md bg-teal-500/85 group-hover:bg-teal-500 transition-all duration-200"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 text-[11px] text-slate-500 font-mono-num overflow-hidden">
            {activitySeries.map((day, idx) => (
              <span
                key={day.dateKey}
                className={`flex-1 text-center truncate ${
                  chartDays === 14 && idx % 2 === 1 ? 'hidden sm:inline' : ''
                }`}
              >
                {day.label}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-5 mt-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600" />
              Sales Revenue
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-500" />
              Purchases (Stock In)
            </span>
          </div>
        </div>

        {/* Stock Movement Volume Chart */}
        <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Stock Movement Volume
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Units received vs. units dispatched per day
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('inventory')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
            >
              Open Audit Log →
            </button>
          </div>

          <div className="relative h-56 flex items-end gap-2 pt-6 pb-2 border-b border-slate-200/80">
            {activitySeries.map((day, idx) => {
              const inH = Math.max(4, Math.round((day.stockInUnits / maxStockUnits) * 100));
              const outH = Math.max(4, Math.round((day.stockOutUnits / maxStockUnits) * 100));
              const isHovered = hoveredStockIdx === idx;
              return (
                <div
                  key={day.dateKey}
                  onMouseEnter={() => setHoveredStockIdx(idx)}
                  onMouseLeave={() => setHoveredStockIdx(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-mono-num whitespace-nowrap shadow-lg pointer-events-none">
                      <div>{day.label}</div>
                      <div className="text-teal-300">In: +{day.stockInUnits} units</div>
                      <div className="text-rose-300">Out: -{day.stockOutUnits} units</div>
                    </div>
                  )}
                  <div className="w-full h-full flex items-end justify-center gap-1 px-0.5">
                    <div
                      style={{ height: `${day.stockInUnits > 0 ? inH : 2}%` }}
                      className="w-1/2 max-w-[18px] rounded-t-md bg-teal-600/85 group-hover:bg-teal-600 transition-all duration-200"
                    />
                    <div
                      style={{ height: `${day.stockOutUnits > 0 ? outH : 2}%` }}
                      className="w-1/2 max-w-[18px] rounded-t-md bg-[#7f1d3a]/80 group-hover:bg-[#7f1d3a] transition-all duration-200"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 text-[11px] text-slate-500 font-mono-num overflow-hidden">
            {activitySeries.map((day, idx) => (
              <span
                key={day.dateKey}
                className={`flex-1 text-center truncate ${
                  chartDays === 14 && idx % 2 === 1 ? 'hidden sm:inline' : ''
                }`}
              >
                {day.label}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-5 mt-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-600" />
              Stock In (Units)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#7f1d3a]" />
              Stock Out (Units)
            </span>
          </div>
        </div>
      </section>

      {/* Low Stock Alert Table + Recent Accounting Snapshot */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 glass-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/75 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Low Stock Alerts & One-Click Restock
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Items at or below their configured reorder threshold
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('products')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              View All Products →
            </button>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All products are currently stocked above their reorder levels.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                    <th className="text-left font-medium px-6 py-3">Product</th>
                    <th className="text-left font-medium px-4 py-3">Category</th>
                    <th className="text-right font-medium px-4 py-3">Stock</th>
                    <th className="text-right font-medium px-4 py-3">Reorder</th>
                    <th className="text-left font-medium px-4 py-3">Status</th>
                    <th className="text-right font-medium px-6 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {lowStockItems.map((product) => {
                    const status = getStockStatus(product);
                    return (
                      <tr key={product.id} className="hover:bg-white/60 transition-colors">
                        <td className="px-6 py-3">
                          <div className="font-medium text-slate-900">{product.name}</div>
                          <div className="text-xs text-slate-500 font-mono-num">
                            {product.sku} · {product.brand}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{product.category}</td>
                        <td className="px-4 py-3 text-right font-mono-num font-semibold text-slate-900">
                          {product.currentStock} {product.unit}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-slate-500">
                          {product.reorderLevel} {product.unit}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-medium ${
                              status === 'out_of_stock' ? 'text-rose-600' : 'text-amber-700'
                            }`}
                          >
                            {getStockStatusLabel(status)}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setQuickRestockProductId(product.id)}
                            aria-label={`Restock ${product.name}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <PackagePlus className="w-3.5 h-3.5" />
                            Restock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Ledger & Cash Snapshot */}
        <div className="xl:col-span-4 glass-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-slate-900">
                Ledger & P&L Summary
              </h3>
              <DollarSign className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Receivables (Paona) & Payables (Dena)
            </p>

            <div className="mt-5 space-y-3.5">
              <div className="flex items-center justify-between py-2 border-b border-slate-200/70 text-sm">
                <span className="text-slate-600">Customer Receivables</span>
                <span className="font-mono-num font-semibold text-teal-700">
                  {formatCurrency(kpis.totalReceivables, sym)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-200/70 text-sm">
                <span className="text-slate-600">Supplier Payables</span>
                <span className="font-mono-num font-semibold text-rose-700">
                  {formatCurrency(kpis.totalPayables, sym)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-200/70 text-sm">
                <span className="text-slate-600">Total Cost of Goods Sold</span>
                <span className="font-mono-num font-medium text-slate-800">
                  {formatCurrency(kpis.totalCostOfGoodsSold, sym)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 text-sm">
                <span className="font-medium text-slate-900">Gross Profit ({kpis.grossMarginPercent}%)</span>
                <span className="font-mono-num font-bold text-indigo-700">
                  {formatCurrency(kpis.grossProfit, sym)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveSection('parties')}
              className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 bg-white/80 hover:bg-white text-xs font-medium text-slate-800 transition-colors cursor-pointer"
            >
              Open Ledger
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('accounting')}
              className="flex-1 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              New Invoice
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
