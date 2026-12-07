import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Boxes,
  ChevronDown,
  DollarSign,
  EyeOff,
  Factory,
  Layers,
  Package,
  PackagePlus,
  Truck,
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
  const [hoveredProdIdx, setHoveredProdIdx] = useState<number | null>(null);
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

  const maxProdChartVal = useMemo(() => {
    let max = 100;
    for (const d of activitySeries) {
      if (d.productionUnits > max) max = d.productionUnits;
      if (d.rawConsumedKg > max) max = d.rawConsumedKg;
    }
    return max * 1.15;
  }, [activitySeries]);

  const categoryStockBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { category: string; itemType: 'raw_material' | 'finished_good'; costVal: number; skus: number }
    >();
    for (const p of state.products) {
      const val = Math.max(0, p.currentStock) * p.costPrice;
      const cur = map.get(p.category) || {
        category: p.category,
        itemType: p.itemType,
        costVal: 0,
        skus: 0,
      };
      cur.costVal += val;
      cur.skus += 1;
      map.set(p.category, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.costVal - a.costVal);
  }, [state.products]);

  const totalCostValSafe = Math.max(1, kpis.costValuation);
  const rawSharePct = Math.round((kpis.rawMaterialValue / totalCostValSafe) * 100);
  const finishedSharePct = Math.max(0, 100 - rawSharePct);

  const kpiCards = [
    {
      label: 'Total Finished Goods Stock',
      value: `${kpis.finishedGoodsUnits.toLocaleString()} Units`,
      sub: `${kpis.finishedGoodsCount} molded SKUs · Cost ${formatCurrency(kpis.finishedGoodsValue, sym)}`,
      icon: Package,
      accent: 'text-[#16324f] bg-slate-100',
      onClick: () => setActiveSection('products'),
    },
    {
      label: 'Raw Materials Stock',
      value: `${kpis.rawMaterialKg.toLocaleString()} Kg`,
      sub: `${kpis.rawMaterialTons} Tons across ${kpis.rawMaterialCount} resins & additives`,
      icon: Layers,
      accent: 'text-teal-700 bg-teal-50',
      onClick: () => setActiveSection('products'),
    },
    {
      label: "Today's Production Output",
      value: `${kpis.todayProductionUnits.toLocaleString()} Units`,
      sub: `Consumed ${kpis.todayRawConsumedKg} Kg · Scrap ${kpis.todayWastageKg} Kg`,
      icon: Factory,
      accent: 'text-[#16324f] bg-slate-100',
      onClick: () => setActiveSection('production'),
    },
    {
      label: 'Low Stock Alerts',
      value: String(kpis.lowStockCount),
      sub:
        kpis.outOfStockCount > 0
          ? `${kpis.outOfStockCount} out of stock · Urgent replenishment`
          : kpis.lowStockCount > 0
            ? 'Granules / finished items below threshold'
            : 'All stock above reorder level',
      icon: AlertTriangle,
      accent:
        kpis.lowStockCount > 0
          ? 'text-amber-700 bg-amber-50'
          : 'text-teal-700 bg-teal-50',
      onClick: () => setActiveSection('inventory'),
    },
    {
      label: 'Pending Orders / Dispatch',
      value: String(kpis.pendingDispatchCount),
      sub: `Queued dispatch value: ${formatCurrency(kpis.pendingDispatchValue, sym)}`,
      icon: Truck,
      accent: 'text-amber-700 bg-amber-50',
      onClick: () => setActiveSection('accounting'),
    },
    {
      label: 'Total Inventory Value (SAR)',
      value: formatCurrency(kpis.costValuation, sym),
      sub: `Selling Valuation: ${formatCurrency(kpis.sellingValuation, sym)}`,
      icon: Boxes,
      accent: 'text-teal-700 bg-teal-50',
      onClick: () => setActiveSection('reports'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1st Landing Page Corporate Hero Banner */}
      {state.settings.showLandingBanner ? (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Arabian Glory Factory Overview Banner"
          className="glass-panel rounded-2xl overflow-hidden relative"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-6 sm:p-7 flex flex-col justify-between gap-5 relative z-10">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-teal-700 tracking-wide">
                  {state.settings.companyName} · Plastic Manufacturing ERP
                </p>
                <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-slate-900 text-balance">
                  Raw Polymer to Molded Dispatch — Live Factory Control
                </h2>
                <p className="text-sm text-slate-600 max-w-xl leading-relaxed">
                  Track HDPE &amp; PP granules, log shift molding batches with automatic scrap tracking, monitor mold stock, and issue SAR delivery notes &amp; buyer ledgers.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveSection('production')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-sm font-medium shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Factory className="w-4 h-4 text-teal-300" />
                  Log Production Batch
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('accounting')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-800 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Truck className="w-4 h-4 text-teal-600" />
                  Create Delivery Note
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ showLandingBanner: false })}
                  aria-label="Hide landing banner"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100/70 transition-colors ml-auto cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  Hide Banner
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[190px] sm:min-h-[220px] bg-gradient-to-br from-slate-100 to-teal-50/40 overflow-hidden border-t lg:border-t-0 lg:border-l border-slate-200/70">
              {!bannerImgError ? (
                <img
                  src={OPERIX_BANNER_SRC}
                  alt="Operix Corporate Banner — Arabian Glory Factory"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerImgError(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 text-center">
                  <div className="font-display font-bold text-2xl text-[#16324f]">
                    OPERIX · ARABIAN GLORY FACTORY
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-surface text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            Show Operix Banner
          </button>
        </div>
      )}

      {/* 6 Factory KPI Summary Cards */}
      <section aria-label="Factory Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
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

      {/* Factory Visual Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Daily Plastic Production vs. Raw Material Consumption */}
        <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Daily Plastic Production vs. Raw Material Consumption
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Finished units molded alongside polymer granules consumed (Kg)
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl">
              {([7, 14] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setChartDays(days)}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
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
              const prodH = Math.max(4, Math.round((day.productionUnits / maxProdChartVal) * 100));
              const rawH = Math.max(4, Math.round((day.rawConsumedKg / maxProdChartVal) * 100));
              const isHovered = hoveredProdIdx === idx;
              return (
                <div
                  key={day.dateKey}
                  onMouseEnter={() => setHoveredProdIdx(idx)}
                  onMouseLeave={() => setHoveredProdIdx(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-mono-num whitespace-nowrap shadow-lg pointer-events-none">
                      <div>{day.label}</div>
                      <div className="text-sky-300">Molded: {day.productionUnits} units</div>
                      <div className="text-teal-300">Raw Used: {day.rawConsumedKg} Kg</div>
                      <div className="text-amber-300">Scrap: {day.wastageKg} Kg</div>
                    </div>
                  )}
                  <div className="w-full h-full flex items-end justify-center gap-1 px-0.5">
                    <div
                      style={{ height: `${day.productionUnits > 0 ? prodH : 2}%` }}
                      className="w-1/2 max-w-[18px] rounded-t-md bg-[#16324f]/90 group-hover:bg-[#16324f] transition-all duration-200"
                    />
                    <div
                      style={{ height: `${day.rawConsumedKg > 0 ? rawH : 2}%` }}
                      className="w-1/2 max-w-[18px] rounded-t-md bg-teal-600/85 group-hover:bg-teal-600 transition-all duration-200"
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
              <span className="w-2.5 h-2.5 rounded-xs bg-[#16324f]" />
              Finished Output (Units)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-600" />
              Raw Polymer Consumed (Kg)
            </span>
          </div>
        </div>

        {/* Stock Breakdown by Category: Raw Materials vs. Finished Goods */}
        <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Stock Breakdown by Category
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Raw Materials vs. Finished Plastic Goods inventory valuation (SAR)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('products')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 transition-colors cursor-pointer"
            >
              Open Catalog →
            </button>
          </div>

          {/* Stacked Split Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-teal-800 font-mono-num">
                Raw Materials ({rawSharePct}%) · {formatCurrency(kpis.rawMaterialValue, sym)}
              </span>
              <span className="font-medium text-[#16324f] font-mono-num">
                Finished Goods ({finishedSharePct}%) · {formatCurrency(kpis.finishedGoodsValue, sym)}
              </span>
            </div>
            <div className="h-3.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div
                style={{ width: `${rawSharePct}%` }}
                className="h-full bg-teal-600 transition-all duration-300"
              />
              <div
                style={{ width: `${finishedSharePct}%` }}
                className="h-full bg-[#16324f] transition-all duration-300"
              />
            </div>
          </div>

          {/* Category Bars */}
          <div className="space-y-3">
            {categoryStockBreakdown.slice(0, 6).map((cat) => {
              const pct = Math.max(4, Math.round((cat.costVal / totalCostValSafe) * 100));
              return (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-800 font-medium truncate">
                      {cat.category}{' '}
                      <span className="text-slate-400 font-normal">
                        · {cat.itemType === 'raw_material' ? 'Raw Material' : 'Finished Good'} ({cat.skus})
                      </span>
                    </span>
                    <span className="font-mono-num font-semibold text-slate-900 shrink-0 ml-2">
                      {formatCurrency(cat.costVal, sym)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        cat.itemType === 'raw_material' ? 'bg-teal-600' : 'bg-[#16324f]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Urgent Low-Stock Alerts + Factory Ledger Snapshot */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 glass-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/75 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Urgent Low-Stock Alerts
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                HDPE/PP granules, additives, and fast-moving molded items below reorder threshold
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('products')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
            >
              View All Items →
            </button>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All raw materials and finished goods are stocked above minimum reorder levels.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                    <th className="text-left font-medium px-6 py-3">Item · SKU / Mold</th>
                    <th className="text-left font-medium px-4 py-3">Type</th>
                    <th className="text-right font-medium px-4 py-3">On Hand</th>
                    <th className="text-right font-medium px-4 py-3">Min Level</th>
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
                            {product.sku}
                            {product.moldNo ? ` · ${product.moldNo}` : ''} · {product.materialGrade}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {product.itemType === 'raw_material' ? 'Raw Material' : 'Finished Good'}
                        </td>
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
                            {product.itemType === 'raw_material' ? 'GRN In' : 'Restock'}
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

        {/* Factory Accounting & Margin Snapshot */}
        <div className="xl:col-span-4 glass-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-slate-900">
                Factory Ledger &amp; SAR P&amp;L
              </h3>
              <DollarSign className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Buyer Receivables &amp; Resin Supplier Payables
            </p>

            <div className="mt-5 space-y-3.5">
              <div className="flex items-center justify-between py-2 border-b border-slate-200/70 text-sm">
                <span className="text-slate-600">Buyer Receivables</span>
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
                <span className="text-slate-600">Dispatch Revenue</span>
                <span className="font-mono-num font-medium text-slate-800">
                  {formatCurrency(kpis.totalRevenue, sym)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 text-sm">
                <span className="font-medium text-slate-900">Gross Profit ({kpis.grossMarginPercent}%)</span>
                <span className="font-mono-num font-bold text-[#16324f]">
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
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-xs font-medium text-white transition-colors cursor-pointer"
            >
              Delivery Note
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
