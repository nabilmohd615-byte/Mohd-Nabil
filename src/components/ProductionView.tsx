import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Download, Factory, Layers, Recycle } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { ShiftType } from '../types/erp';
import { downloadFile } from '../utils/download';
import { formatCurrency } from '../utils/erpLogic';

export function ProductionView() {
  const { state, kpis, globalSearch, recordProduction, notify } = useErp();
  const sym = state.settings.currencySymbol;
  const deferredSearch = useDeferredValue(globalSearch);

  const rawMaterials = useMemo(
    () => state.products.filter((p) => p.itemType === 'raw_material'),
    [state.products]
  );
  const finishedGoods = useMemo(
    () => state.products.filter((p) => p.itemType === 'finished_good'),
    [state.products]
  );

  const [batchNumber, setBatchNumber] = useState(
    () => `BCH-2026-${String((state.productionBatches?.length || 0) + 42).padStart(3, '0')}`
  );
  const [shift, setShift] = useState<ShiftType>('Morning');
  const [machineNo, setMachineNo] = useState('INJ-M01');
  const [operatorName, setOperatorName] = useState('Tariq Al-Mutairi');
  const [rawMaterialId, setRawMaterialId] = useState(rawMaterials[0]?.id || '');
  const [rawUsedQty, setRawUsedQty] = useState('100');
  const [finishedProductId, setFinishedProductId] = useState(finishedGoods[0]?.id || '');
  const [producedQty, setProducedQty] = useState('120');
  const [moldNo, setMoldNo] = useState(finishedGoods[0]?.moldNo || 'MLD-101');
  const [wastageKg, setWastageKg] = useState('2.5');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const selectedRaw =
    rawMaterials.find((p) => p.id === rawMaterialId) || rawMaterials[0];
  const selectedFinished =
    finishedGoods.find((p) => p.id === finishedProductId) || finishedGoods[0];

  useEffect(() => {
    if (selectedFinished?.moldNo) {
      setMoldNo(selectedFinished.moldNo);
    }
  }, [selectedFinished?.id, selectedFinished?.moldNo]);

  const rawUsedNum = Number(rawUsedQty) || 0;
  const producedNum = Number(producedQty) || 0;
  const wastageNum = Number(wastageKg) || 0;
  const estMaterialCost = selectedRaw ? rawUsedNum * selectedRaw.costPrice : 0;
  const scrapPct = rawUsedNum > 0 ? Math.round((wastageNum / rawUsedNum) * 1000) / 10 : 0;

  const totalWastageAllTime = useMemo(
    () => (state.productionBatches || []).reduce((s, b) => s + b.wastageKg, 0),
    [state.productionBatches]
  );

  const filteredBatches = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = state.productionBatches || [];
    if (!q) return list;
    return list.filter(
      (b) =>
        b.batchNumber.toLowerCase().includes(q) ||
        b.moldNo.toLowerCase().includes(q) ||
        b.machineNo.toLowerCase().includes(q) ||
        b.operatorName.toLowerCase().includes(q) ||
        b.rawMaterialName.toLowerCase().includes(q) ||
        b.finishedProductName.toLowerCase().includes(q)
    );
  }, [deferredSearch, state.productionBatches]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedRaw || !selectedFinished) {
      setError('Ensure at least one Raw Material and one Finished Plastic Good exist in the catalog.');
      return;
    }
    try {
      const created = recordProduction({
        batchNumber,
        shift,
        machineNo,
        operatorName,
        moldNo,
        rawMaterialId: selectedRaw.id,
        rawUsedQty: Number(rawUsedQty),
        finishedProductId: selectedFinished.id,
        producedQty: Number(producedQty),
        wastageKg: Number(wastageKg) || 0,
        note,
      });
      const nextNum = (state.productionBatches?.length || 0) + 43;
      setBatchNumber(`BCH-2026-${String(nextNum).padStart(3, '0')}`);
      setNote('');
      if (created.wastageKg > 0) {
        notify(`Scrap logged: ${created.wastageKg} Kg on ${created.batchNumber}`, 'info');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record production batch.');
    }
  };

  const handleExportBatchesCsv = () => {
    const headers = [
      'BatchNo',
      'Timestamp',
      'Shift',
      'MachineNo',
      'Operator',
      'MoldNo',
      'RawMaterial',
      'RawUsed',
      'RawUnit',
      'FinishedGood',
      'ProducedQty',
      'FinishedUnit',
      'WastageKg',
      'Note',
    ];
    const rows = filteredBatches.map((b) =>
      [
        b.batchNumber,
        b.timestamp,
        b.shift,
        b.machineNo,
        `"${b.operatorName.replace(/"/g, '""')}"`,
        b.moldNo,
        `"${b.rawMaterialName.replace(/"/g, '""')}"`,
        b.rawUsedQty,
        b.rawMaterialUnit,
        `"${b.finishedProductName.replace(/"/g, '""')}"`,
        b.producedQty,
        b.finishedProductUnit,
        b.wastageKg,
        `"${b.note.replace(/"/g, '""')}"`,
      ].join(',')
    );
    downloadFile(
      '\uFEFF' + [headers.join(','), ...rows].join('\n'),
      'arabian-glory-production-batches.csv',
      'text/csv;charset=utf-8;'
    );
    notify('Exported production batch log to CSV', 'success');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Factory Production Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Today&apos;s Molded Output</div>
            <div className="font-display font-bold text-xl sm:text-2xl text-slate-900 tabular-nums mt-1">
              {kpis.todayProductionUnits.toLocaleString()} Units
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#16324f] flex items-center justify-center shrink-0">
            <Factory className="w-5 h-5" />
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Today&apos;s Polymer Consumed</div>
            <div className="font-display font-bold text-xl sm:text-2xl text-teal-700 tabular-nums mt-1">
              {kpis.todayRawConsumedKg.toLocaleString()} Kg
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Total Logged Wastage / Scrap</div>
            <div className="font-display font-bold text-xl sm:text-2xl text-amber-700 tabular-nums mt-1">
              {Math.round(totalWastageAllTime * 10) / 10} Kg
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Recycle className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Log Molding Batch Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 glass-panel rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="font-display font-bold text-base text-slate-900">
              Log Production &amp; Molding Batch
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deducts raw polymer granules, adds molded finished goods &amp; logs scrap automatically
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="prod-batch-no" className="block text-xs font-medium text-slate-700 mb-1">
                Batch No *
              </label>
              <input
                id="prod-batch-no"
                type="text"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>

            <div>
              <label htmlFor="prod-shift" className="block text-xs font-medium text-slate-700 mb-1">
                Shift
              </label>
              <select
                id="prod-shift"
                value={shift}
                onChange={(e) => setShift(e.target.value as ShiftType)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
              >
                <option value="Morning">Morning Shift</option>
                <option value="Night">Night Shift</option>
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="prod-machine" className="block text-xs font-medium text-slate-700 mb-1">
                Machine
              </label>
              <input
                id="prod-machine"
                type="text"
                value={machineNo}
                onChange={(e) => setMachineNo(e.target.value)}
                placeholder="INJ-M01"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="prod-operator" className="block text-xs font-medium text-slate-700 mb-1">
                Operator / Supervisor
              </label>
              <input
                id="prod-operator"
                type="text"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-mold-no" className="block text-xs font-medium text-slate-700 mb-1">
                Mold No
              </label>
              <input
                id="prod-mold-no"
                type="text"
                value={moldNo}
                onChange={(e) => setMoldNo(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num"
              />
            </div>
          </div>

          {/* Raw Material Consumed */}
          <div className="p-3.5 rounded-xl bg-teal-50/50 border border-teal-200/70 space-y-3">
            <div className="text-xs font-semibold text-teal-900">
              1. Raw Material Consumed (Deducts Stock)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="prod-raw-select" className="block text-[11px] font-medium text-slate-700 mb-1">
                  Raw Material
                </label>
                <select
                  id="prod-raw-select"
                  value={selectedRaw?.id || ''}
                  onChange={(e) => setRawMaterialId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
                >
                  {rawMaterials.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.currentStock} {r.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prod-raw-qty" className="block text-[11px] font-medium text-slate-700 mb-1">
                  Qty Used ({selectedRaw?.unit || 'Kg'})
                </label>
                <input
                  id="prod-raw-qty"
                  type="number"
                  min="0.1"
                  step="any"
                  value={rawUsedQty}
                  onChange={(e) => setRawUsedQty(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num"
                />
              </div>
            </div>
          </div>

          {/* Finished Plastic Output */}
          <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-3">
            <div className="text-xs font-semibold text-slate-900">
              2. Finished Plastic Goods Produced (Adds Stock)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="prod-fin-select" className="block text-[11px] font-medium text-slate-700 mb-1">
                  Finished Item
                </label>
                <select
                  id="prod-fin-select"
                  value={selectedFinished?.id || ''}
                  onChange={(e) => setFinishedProductId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
                >
                  {finishedGoods.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.moldNo || f.sku} · Stock: {f.currentStock})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prod-fin-qty" className="block text-[11px] font-medium text-slate-700 mb-1">
                  Produced ({selectedFinished?.unit || 'Pcs'})
                </label>
                <input
                  id="prod-fin-qty"
                  type="number"
                  min="1"
                  step="any"
                  value={producedQty}
                  onChange={(e) => setProducedQty(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="prod-wastage" className="block text-xs font-medium text-slate-700 mb-1">
                Wastage / Scrap (Kg)
              </label>
              <input
                id="prod-wastage"
                type="number"
                min="0"
                step="0.1"
                value={wastageKg}
                onChange={(e) => setWastageKg(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-mono-num"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="prod-note" className="block text-xs font-medium text-slate-700 mb-1">
                Production Note
              </label>
              <input
                id="prod-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Cycle time, color mix, QC inspection"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Raw Polymer Cost</span>
              <strong className="font-mono-num text-slate-900">
                {formatCurrency(estMaterialCost, sym)}
              </strong>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Batch Scrap Rate · Yield</span>
              <span className="font-mono-num text-slate-800">
                {scrapPct}% scrap · {producedNum} {selectedFinished?.unit || 'Pcs'}
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-sm font-medium shadow-xs transition-colors cursor-pointer"
          >
            Record Molding Batch &amp; Update Stock
          </button>
        </form>

        {/* Batch History (Mobile Cards + Laptop Table) */}
        <div className="xl:col-span-7 glass-panel rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200/75 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Production &amp; Molding Batch History
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {filteredBatches.length} molding runs recorded with polymer consumption &amp; scrap
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportBatchesCsv}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>

          {filteredBatches.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No production batches match your current search.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-200/70">
                {filteredBatches.map((batch) => (
                  <div key={batch.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono-num font-bold text-sm text-slate-900">
                          {batch.batchNumber}
                        </div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {batch.machineNo} · {batch.moldNo} · {batch.shift} Shift
                        </div>
                      </div>
                      <span className="font-mono-num text-xs font-semibold text-amber-700">
                        {batch.wastageKg} Kg scrap
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                      <div className="p-2 rounded-lg bg-rose-50/70 border border-rose-100">
                        <div className="text-slate-600 truncate">{batch.rawMaterialName}</div>
                        <div className="font-mono-num font-semibold text-rose-700 mt-0.5">
                          -{batch.rawUsedQty} {batch.rawMaterialUnit}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-teal-50/70 border border-teal-100">
                        <div className="text-slate-800 truncate">{batch.finishedProductName}</div>
                        <div className="font-mono-num font-semibold text-teal-700 mt-0.5">
                          +{batch.producedQty} {batch.finishedProductUnit}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Operator: {batch.operatorName}</span>
                      <span className="font-mono-num">
                        {new Date(batch.timestamp).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                      <th className="text-left font-medium px-4 py-3">Batch · Machine</th>
                      <th className="text-left font-medium px-3 py-3">Raw Used</th>
                      <th className="text-left font-medium px-3 py-3">Molded Output</th>
                      <th className="text-right font-medium px-3 py-3">Scrap</th>
                      <th className="text-left font-medium px-4 py-3">Shift · Operator</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60">
                    {filteredBatches.map((batch) => (
                      <tr key={batch.id} className="hover:bg-white/70 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono-num font-semibold text-slate-900">
                            {batch.batchNumber}
                          </div>
                          <div className="text-xs text-slate-500 font-mono-num">
                            {batch.machineNo} · {batch.moldNo}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs font-medium text-slate-800">
                            {batch.rawMaterialName}
                          </div>
                          <div className="text-xs font-mono-num text-rose-700">
                            -{batch.rawUsedQty} {batch.rawMaterialUnit}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs font-medium text-slate-900">
                            {batch.finishedProductName}
                          </div>
                          <div className="text-xs font-mono-num font-semibold text-teal-700">
                            +{batch.producedQty} {batch.finishedProductUnit}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-xs text-amber-700 whitespace-nowrap">
                          {batch.wastageKg} Kg
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div className="font-medium text-slate-800">
                            {batch.shift} · {batch.operatorName}
                          </div>
                          <div className="text-slate-400 font-mono-num">
                            {new Date(batch.timestamp).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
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
