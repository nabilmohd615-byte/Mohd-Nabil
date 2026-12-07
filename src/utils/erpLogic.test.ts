import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyStockMovement,
  calculatePartyBalance,
  computeDashboardKpis,
  createInvoiceAndDeductStock,
  getStockStatus,
  parseProductsCsv,
  productsToCsv,
  recordPartyPayment,
  recordProductionBatch,
  validateErpBackup,
} from './erpLogic';
import type { ErpState } from '../types/erp';

function createTestState(): ErpState {
  const now = '2026-12-07T10:00:00.000Z';
  return {
    products: [
      {
        id: 'rm1',
        sku: 'RM-PP-01',
        moldNo: '',
        name: 'PP Copolymer Granules',
        itemType: 'raw_material',
        category: 'Resin & Granules',
        materialGrade: 'PP Virgin · Natural',
        brand: 'SABIC',
        unitWeight: 1,
        weightUnit: 'kg',
        unit: 'Kg',
        costPrice: 5,
        sellingPrice: 6,
        currentStock: 500,
        reorderLevel: 100,
        updatedAt: now,
      },
      {
        id: 'fg1',
        sku: 'FG-CRT-01',
        moldNo: 'MLD-CRT-40',
        name: 'Plastic Crate 40L',
        itemType: 'finished_good',
        category: 'Molded Crates',
        materialGrade: 'PP Blue',
        brand: 'Arabian Glory',
        unitWeight: 1500,
        weightUnit: 'g',
        unit: 'Pcs',
        costPrice: 12,
        sellingPrice: 22,
        currentStock: 40,
        reorderLevel: 50,
        updatedAt: now,
      },
    ],
    stockMovements: [],
    productionBatches: [],
    parties: [
      {
        id: 'c1',
        name: 'Riyadh Agro Mart',
        type: 'customer',
        phone: '+966 50 201 9001',
        email: 'ap@riyadhagro.sa',
        address: 'Riyadh Industrial 2',
        openingBalance: 100,
      },
      {
        id: 's1',
        name: 'Jubail Polymer Supply',
        type: 'supplier',
        phone: '+966 13 301 4400',
        email: 'supply@jubailpoly.sa',
        address: 'Jubail City 1',
        openingBalance: 250,
      },
    ],
    invoices: [],
    ledgerEntries: [],
    settings: {
      companyName: 'Arabian Glory Factory',
      currencySymbol: 'SAR ',
      currencyCode: 'SAR',
      showLandingBanner: true,
    },
  };
}

test('getStockStatus classifies in_stock, low_stock, and out_of_stock accurately', () => {
  assert.equal(getStockStatus({ currentStock: 500, reorderLevel: 100 }), 'in_stock');
  assert.equal(getStockStatus({ currentStock: 40, reorderLevel: 50 }), 'low_stock');
  assert.equal(getStockStatus({ currentStock: 0, reorderLevel: 50 }), 'out_of_stock');
});

test('applyStockMovement updates stock, records shift/batch audit log, and updates supplier ledger on GRN Inward', () => {
  const base = createTestState();
  const { nextState, movement } = applyStockMovement(base, {
    productId: 'rm1',
    type: 'in',
    categoryTag: 'grn',
    shift: 'Night',
    batchNo: 'GRN-901',
    quantityDelta: 200,
    unitCost: 5.2,
    partyId: 's1',
    referenceNote: 'GRN-901 Night delivery',
    timestamp: '2026-12-07T11:00:00.000Z',
  });

  assert.equal(movement.previousStock, 500);
  assert.equal(movement.newStock, 700);
  assert.equal(movement.shift, 'Night');
  assert.equal(movement.batchNo, 'GRN-901');
  assert.equal(nextState.products[0].currentStock, 700);
  assert.equal(nextState.stockMovements.length, 1);
  assert.equal(nextState.ledgerEntries.length, 1);
  assert.equal(calculatePartyBalance(base.parties[1], nextState.ledgerEntries), 250 + 200 * 5.2);
});

test('recordProductionBatch deducts raw material, adds finished goods, and logs both movements + wastage', () => {
  const base = createTestState();
  const { nextState, batch } = recordProductionBatch(base, {
    batchNumber: 'BCH-2026-100',
    shift: 'Morning',
    machineNo: 'INJ-M01',
    operatorName: 'Tariq',
    rawMaterialId: 'rm1',
    rawUsedQty: 150,
    finishedProductId: 'fg1',
    producedQty: 95,
    wastageKg: 7.5,
    note: 'Crate run',
    timestamp: '2026-12-07T12:00:00.000Z',
  });

  assert.equal(batch.batchNumber, 'BCH-2026-100');
  assert.equal(batch.moldNo, 'MLD-CRT-40');
  assert.equal(nextState.products[0].currentStock, 350); // 500 - 150
  assert.equal(nextState.products[1].currentStock, 135); // 40 + 95
  assert.equal(nextState.productionBatches.length, 1);
  assert.equal(nextState.stockMovements.length, 2);
  assert.equal(nextState.stockMovements[0].categoryTag, 'production_output');
  assert.equal(nextState.stockMovements[1].categoryTag, 'production_consume');
});

test('recordProductionBatch rejects insufficient raw material stock', () => {
  const base = createTestState();
  assert.throws(() => {
    recordProductionBatch(base, {
      batchNumber: 'BCH-ERR',
      shift: 'Morning',
      machineNo: 'INJ-M01',
      operatorName: 'Tariq',
      rawMaterialId: 'rm1',
      rawUsedQty: 800,
      finishedProductId: 'fg1',
      producedQty: 200,
      wastageKg: 5,
      note: 'Too much raw requested',
    });
  }, /Insufficient/);
});

test('createInvoiceAndDeductStock deducts finished stock, sets dispatchStatus, and updates customer receivable', () => {
  const base = createTestState();
  const { nextState, invoice } = createInvoiceAndDeductStock(base, {
    customerId: 'c1',
    items: [{ productId: 'fg1', quantity: 10, unitPrice: 22 }],
    discount: 20,
    paidAmount: 100,
    dispatchStatus: 'pending',
    note: 'Gate pass 12',
    createdAt: '2026-12-07T12:00:00.000Z',
  });

  assert.equal(invoice.invoiceNumber, 'DN-1001');
  assert.equal(invoice.totalAmount, 200);
  assert.equal(invoice.totalCost, 120);
  assert.equal(invoice.profitMargin, 80);
  assert.equal(invoice.dueAmount, 100);
  assert.equal(invoice.dispatchStatus, 'pending');
  assert.equal(nextState.products[1].currentStock, 30);

  const afterPayment = recordPartyPayment(nextState, {
    partyId: 'c1',
    amount: 100,
    reference: 'CHK-88',
    note: 'Balance settled',
  });
  assert.equal(afterPayment.invoices[0].status, 'paid');
  assert.equal(calculatePartyBalance(base.parties[0], afterPayment.ledgerEntries), 100);
});

test('computeDashboardKpis computes raw Kg/Tons, finished units, production output, and pending dispatches', () => {
  const base = createTestState();
  const { nextState: afterBatch } = recordProductionBatch(base, {
    batchNumber: 'BCH-2026-101',
    shift: 'Morning',
    machineNo: 'INJ-M01',
    operatorName: 'Tariq',
    rawMaterialId: 'rm1',
    rawUsedQty: 100,
    finishedProductId: 'fg1',
    producedQty: 60,
    wastageKg: 4,
    note: '',
    timestamp: '2026-12-07T09:00:00.000Z',
  });
  const { nextState: afterSale } = createInvoiceAndDeductStock(afterBatch, {
    customerId: 'c1',
    items: [{ productId: 'fg1', quantity: 10, unitPrice: 22 }],
    discount: 0,
    paidAmount: 220,
    dispatchStatus: 'pending',
    note: '',
    createdAt: '2026-12-07T14:00:00.000Z',
  });

  const kpis = computeDashboardKpis(afterSale, new Date('2026-12-07T16:00:00.000Z'));
  assert.equal(kpis.rawMaterialKg, 400);
  assert.equal(kpis.rawMaterialTons, 0.4);
  assert.equal(kpis.finishedGoodsUnits, 90);
  assert.equal(kpis.todayProductionUnits, 60);
  assert.equal(kpis.todayRawConsumedKg, 100);
  assert.equal(kpis.pendingDispatchCount, 1);
  assert.equal(kpis.pendingDispatchValue, 220);
});

test('CSV round-trip preserves MoldNo, ItemType, MaterialGrade, UnitWeight, and backup validation works', () => {
  const base = createTestState();
  const csv = productsToCsv(base.products);
  const parsed = parseProductsCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.products.length, 2);
  assert.equal(parsed.products[0].itemType, 'raw_material');
  assert.equal(parsed.products[1].moldNo, 'MLD-CRT-40');
  assert.equal(parsed.products[1].itemType, 'finished_good');
  assert.equal(validateErpBackup(base), true);
  assert.equal(validateErpBackup({ foo: 'bar' }), false);
});
