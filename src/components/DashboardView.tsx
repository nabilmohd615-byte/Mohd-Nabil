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
  const [activeProdIdx, setActiveProdIdx] = useState<number | null>(null);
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

  const selectedDay =
    activeProdIdx !== null && activitySeries[activeProdIdx]
      ? activitySeries[activeProdIdx]
      : activitySeries[activitySeries.length - 1] || null;

  const kpiCards = [
    {
      label: 'Finished Goods Stock',
      value: `${kpis.finishedGoodsUnits.toLocaleString()} Units`,
      sub: `${kpis.finishedGoodsCount} SKUs · ${formatCurrency(kpis.finishedGoodsValue, sym)}`,
      icon: Package,
      accent: 'text-[#16324f] bg-slate-100',
      onClick: () => setActiveSection('products'),
    },
    {
      label: 'Raw Materials Stock',
      value: `${kpis.rawMaterialKg.toLocaleString()} Kg`,
      sub: `${kpis.rawMaterialTons} Tons · ${kpis.rawMaterialCount} resins`,
      icon: Layers,
      accent: 'text-teal-700 bg-teal-50',
      onClick: () => setActiveSection('products'),
    },
    {
      label: "Today's Production",
      value: `${kpis.todayProductionUnits.toLocaleString()} Units`,
      sub: `Used ${kpis.todayRawConsumedKg} Kg · Scrap ${kpis.todayWastageKg} Kg`,
      icon: Factory,
      accent: 'text-[#16324f] bg-slate-100',
      onClick: () => setActiveSection('production'),
    },
    {
      label: 'Low Stock Alerts',
      value: String(kpis.lowStockCount),
      sub:
        kpis.outOfStockCount > 0
          ? `${kpis.outOfStockCount} out of stock · Urgent`
          : kpis.lowStockCount > 0
            ? 'Items below reorder threshold'
            : 'All stock healthy',
      icon: AlertTriangle,
      accent:
        kpis.lowStockCount > 0
          ? 'text-amber-700 bg-amber-50'
          : 'text-teal-700 bg-teal-50',
      onClick: () => setActiveSection('inventory'),
    },
    {
      label: 'Pending Dispatch',
      value: String(kpis.pendingDispatchCount),
      sub: `Queued: ${formatCurrency(kpis.pendingDispatchValue, sym)}`,
      icon: Truck,
      accent: 'text-amber-700 bg-amber-50',
      onClick: () => setActiveSection('accounting'),
    },
    {
      label: 'Inventory Value',
      value: formatCurrency(kpis.costValuation, sym),
      sub: `Retail: ${formatCurrency(kpis.sellingValuation, sym)}`,
      icon: Boxes,
      accent: 'text-teal-700 bg-teal-50',
      onClick: () => setActiveSection('reports'),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 1st Landing Page Corporate Hero Banner */}
      {state.settings.showLandingBanner ? (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Arabian Glory Factory Overview Banner"
          className="glass-panel rounded-2xl overflow-hidden relative"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-4 sm:p-6 lg:p-7 flex flex-col justify-between gap-4 sm:gap-5 relative z-10">
              <div className="space-y-1.5 sm:space-y-2">
                <p className="text-xs font-semibold text-teal-700 tracking-wide">
                  {state.settings.companyName} · Plastic Manufacturing ERP
                </p>
                <h2 className="font-display font-bold text-xl sm:text-2xl lg:text-3xl tracking-tight text-slate-900 text-balance">
                  Raw Polymer to Molded Dispatch — Live Factory Control
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 max-w-xl leading-relaxed">
                  Track HDPE &amp; PP granules, log shift molding batches with automatic scrap tracking, monitor mold stock, and issue SAR delivery notes &amp; buyer ledgers.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSection('production')}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs sm:text-sm font-medium shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Factory className="w-4 h-4 text-teal-300 shrink-0" />
                  Log Batch
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('accounting')}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Truck className="w-4 h-4 text-teal-600 shrink-0" />
                  Delivery Note
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ showLandingBanner: false })}
                  aria-label="Hide landing banner"
                  className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100/70 transition-colors ml-auto whitespace-nowrap cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Hide</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 relative h-40 sm:h-52 lg:h-auto lg:min-h-[220px] bg-gradient-to-br from-slate-100 to-teal-50/40 overflow-hidden border-t lg:border-t-0 lg:border-l border-slate-200/70">
              {!bannerImgError ? (
                <img
                  src={OPERIX_BANNER_SRC}
                  alt="Operix Corporate Banner — Arabian Glory Factory"
                  decoding="async"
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
              <div className="absolute inset-0 bg-gradient-to-r from-white/25 via-transparent to-transparent pointer-events-none" />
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

      {/* 6 Factory KPI Summary Cards (2-col compact on mobile, 3-col on laptop) */}
      <section aria-label="Factory Key Performance Indicators" className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="glass-panel rounded-2xl p-3.5 sm:p-5 text-left hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] transition-all duration-150 group cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                  {card.label}
                </div>
                <div className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5" />
                </div>
              </div>
              <div className="font-display font-bold text-[17px] sm:text-xl lg:text-2xl text-slate-900 mt-1 sm:mt-1.5 tabular-nums truncate">
                {card.value}
              </div>
              <div className="text-[10.5px] sm:text-xs text-slate-500 mt-1.5 sm:mt-2.5 truncate font-mono-num">
                {card.sub}
              </div>
            </button>
          );
        })}
      </section>

      {/* Factory Visual Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5">
        {/* Daily Plastic Production vs. Raw Material Consumption */}
        <div className="glass-panel rounded-2xl p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
            <div className="min-w-0">
              <h3 className="font-display font-semibold text-sm sm:text-base text-slate-900">
                Daily Plastic Production vs. Raw Material
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tap or hover bars to inspect molded units &amp; resin usage
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl shrink-0">
              {([7, 14] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    setChartDays(days);
                    setActiveProdIdx(null);
                  }}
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

          {/* Crisp selected/latest day telemetry readout — never clips on narrow mobile edges */}
          {selectedDay && (
            <div className="mb-3 px-3 py-2 rounded-xl bg-slate-50/90 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <span className="font-semibold text-slate-800">{selectedDay.label}</span>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[#16324f] font-semibold">
                  Molded: {selectedDay.productionUnits}
                </span>
                <span className="text-teal-700 font-semibold">
                  Raw: {selectedDay.rawConsumedKg} Kg
                </span>
                <span className="text-amber-700">
                  Scrap: {selectedDay.wastageKg} Kg
                </span>
              </div>
            </div>
          )}

          <div className="relative h-44 sm:h-52 flex items-end gap-1.5 sm:gap-2 pt-3 pb-2 border-b border-slate-200/80">
            {activitySeries.map((day, idx) => {
              const prodH = Math.max(4, Math.round((day.productionUnits / maxProdChartVal) * 100));
              const rawH = Math.max(4, Math.round((day.rawConsumedKg / maxProdChartVal) * 100));
              const isSelected = activeProdIdx === idx;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onMouseEnter={() => setActiveProdIdx(idx)}
                  onClick={() => setActiveProdIdx(isSelected ? null : idx)}
                  aria-label={`${day.label}: ${day.productionUnits} units molded, ${day.rawConsumedKg} Kg raw`}
                  className={`flex-1 h-full flex flex-col justify-end items-center rounded-t-lg transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-200/45' : 'hover:bg-slate-100/60'
                  }`}
                >
                  <div className="w-full h-full flex items-end justify-center gap-0.5 sm:gap-1 px-0.5">
                    <div
                      style={{ height: `${day.productionUnits > 0 ? prodH : 2}%` }}
                      className="w-1/2 max-w-[18px] rounded-t-md bg-[#16324f]/90 transition-all duration-150"
                    />
                    <div
                      style={{ height: `${day.rawConsumedKg > 0 ? rawH : 2}%` }}
                      className="w-1/2 max-w-[18px] rounded-t-md bg-teal-600/85 transition-all duration-150"
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-1 sm:gap-2 pt-2 text-[10px] sm:text-[11px] text-slate-500 font-mono-num overflow-hidden">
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

          <div className="flex flex-wrap items-center gap-4 sm:gap-5 mt-3.5 text-xs text-slate-600">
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
        <div className="glass-panel rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-sm sm:text-base text-slate-900">
                Stock Breakdown by Category
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Raw Materials vs. Finished Plastic Goods valuation (SAR)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('products')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 transition-colors whitespace-nowrap cursor-pointer"
            >
              Open Catalog →
            </button>
          </div>

          {/* Stacked Split Bar */}
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
              <span className="font-medium text-teal-800 font-mono-num">
                Raw Materials ({rawSharePct}%) · {formatCurrency(kpis.rawMaterialValue, sym)}
              </span>
              <span className="font-medium text-[#16324f] font-mono-num">
                Finished ({finishedSharePct}%) · {formatCurrency(kpis.finishedGoodsValue, sym)}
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
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-800 font-medium truncate">
                      {cat.category}{' '}
                      <span className="text-slate-400 font-normal">
                        · {cat.itemType === 'raw_material' ? 'Raw' : 'Finished'} ({cat.skus})
                      </span>
                    </span>
                    <span className="font-mono-num font-semibold text-slate-900 shrink-0">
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
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
        <div className="xl:col-span-8 glass-panel rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200/75 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-semibold text-sm sm:text-base text-slate-900">
                Urgent Low-Stock Alerts
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Granules, additives, and molded items below reorder threshold
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('products')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap cursor-pointer"
            >
              View All Items →
            </button>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All raw materials and finished goods are stocked above minimum reorder levels.
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-slate-200/70">
                {lowStockItems.map((product) => {
                  const status = getStockStatus(product);
                  return (
                    <div key={product.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="font-medium text-sm text-slate-900 truncate">{product.name}</div>
                        <div className="text-xs text-slate-500 font-mono-num truncate">
                          {product.sku}
                          {product.moldNo ? ` · ${product.moldNo}` : ''}
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono-num font-semibold text-slate-800">
                            {product.currentStock} / {product.reorderLevel} {product.unit}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span
                            className={`font-medium ${
                              status === 'out_of_stock' ? 'text-rose-600' : 'text-amber-700'
                            }`}
                          >
                            {getStockStatusLabel(status)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQuickRestockProductId(product.id)}
                        aria-label={`Restock ${product.name}`}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium shrink-0 whitespace-nowrap cursor-pointer"
                      >
                        <PackagePlus className="w-3.5 h-3.5" />
                        {product.itemType === 'raw_material' ? 'GRN In' : 'Restock'}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Laptop / Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                      <th className="text-left font-medium px-5 py-3">Item · SKU / Mold</th>
                      <th className="text-left font-medium px-3 py-3">Type</th>
                      <th className="text-right font-medium px-3 py-3">On Hand</th>
                      <th className="text-right font-medium px-3 py-3">Min Level</th>
                      <th className="text-left font-medium px-3 py-3">Status</th>
                      <th className="text-right font-medium px-5 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60">
                    {lowStockItems.map((product) => {
                      const status = getStockStatus(product);
                      return (
                        <tr key={product.id} className="hover:bg-white/60 transition-colors">
                          <td className="px-5 py-3">
                            <div className="font-medium text-slate-900">{product.name}</div>
                            <div className="text-xs text-slate-500 font-mono-num">
                              {product.sku}
                              {product.moldNo ? ` · ${product.moldNo}` : ''} · {product.materialGrade}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                            {product.itemType === 'raw_material' ? 'Raw Material' : 'Finished Good'}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                            {product.currentStock} {product.unit}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-slate-500 whitespace-nowrap">
                            {product.reorderLevel} {product.unit}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span
                              className={`text-xs font-medium ${
                                status === 'out_of_stock' ? 'text-rose-600' : 'text-amber-700'
                              }`}
                            >
                              {getStockStatusLabel(status)}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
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
            </>
          )}
        </div>

        {/* Factory Accounting & Margin Snapshot */}
        <div className="xl:col-span-4 glass-panel rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-sm sm:text-base text-slate-900">
                Factory Ledger &amp; SAR P&amp;L
              </h3>
              <DollarSign className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Buyer Receivables &amp; Resin Supplier Payables
            </p>

            <div className="mt-4 sm:mt-5 space-y-3">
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
              className="flex-1 min-h-[42px] py-2.5 px-3 rounded-xl border border-slate-200 bg-white/80 hover:bg-white text-xs font-medium text-slate-800 transition-colors cursor-pointer"
            >
              Open Ledger
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('accounting')}
              className="flex-1 min-h-[42px] py-2.5 px-3 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-xs font-medium text-white transition-colors cursor-pointer"
            >
              Delivery Note
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
