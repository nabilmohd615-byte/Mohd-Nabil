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
  validateErpBackup,
} from './erpLogic';
import type { ErpState } from '../types/erp';

function createTestState(): ErpState {
  const now = '2026-12-07T10:00:00.000Z';
  return {
    products: [
      {
        id: 'p1',
        sku: 'OPX-101',
        name: 'Wireless Barcode Scanner',
        category: 'Hardware',
        brand: 'Zebra',
        unit: 'Pcs',
        costPrice: 40,
        sellingPrice: 65,
        currentStock: 20,
        reorderLevel: 5,
        updatedAt: now,
      },
      {
        id: 'p2',
        sku: 'OPX-102',
        name: 'Thermal Receipt Paper 80mm',
        category: 'Consumables',
        brand: 'Epson',
        unit: 'Box',
        costPrice: 12,
        sellingPrice: 18,
        currentStock: 3,
        reorderLevel: 5,
        updatedAt: now,
      },
    ],
    stockMovements: [],
    parties: [
      {
        id: 'c1',
        name: 'Metro Retail Mart',
        type: 'customer',
        phone: '+1 555 201 9001',
        email: 'ap@metroretail.com',
        address: '44 Market St',
        openingBalance: 100,
      },
      {
        id: 's1',
        name: 'Apex Tech Distributors',
        type: 'supplier',
        phone: '+1 555 301 4400',
        email: 'supply@apextech.com',
        address: '890 Industrial Way',
        openingBalance: 250,
      },
    ],
    invoices: [],
    ledgerEntries: [],
    settings: {
      companyName: 'Operix Demo',
      currencySymbol: '$',
      currencyCode: 'USD',
      showLandingBanner: true,
    },
  };
}

test('getStockStatus classifies in_stock, low_stock, and out_of_stock accurately', () => {
  assert.equal(getStockStatus({ currentStock: 20, reorderLevel: 5 }), 'in_stock');
  assert.equal(getStockStatus({ currentStock: 5, reorderLevel: 5 }), 'low_stock');
  assert.equal(getStockStatus({ currentStock: 0, reorderLevel: 5 }), 'out_of_stock');
});

test('applyStockMovement updates product stock, creates audit log, and updates supplier ledger on Stock In', () => {
  const base = createTestState();
  const { nextState, movement } = applyStockMovement(base, {
    productId: 'p2',
    type: 'in',
    quantityDelta: 10,
    unitCost: 12,
    partyId: 's1',
    referenceNote: 'PO-5001',
    timestamp: '2026-12-07T11:00:00.000Z',
  });

  assert.equal(movement.previousStock, 3);
  assert.equal(movement.newStock, 13);
  assert.equal(nextState.products[1].currentStock, 13);
  assert.equal(nextState.stockMovements.length, 1);
  assert.equal(nextState.ledgerEntries.length, 1);
  assert.equal(calculatePartyBalance(base.parties[1], nextState.ledgerEntries), 370);
});

test('applyStockMovement rejects negative resulting stock', () => {
  const base = createTestState();
  assert.throws(() => {
    applyStockMovement(base, {
      productId: 'p2',
      type: 'out',
      quantityDelta: 10,
      referenceNote: 'Too large dispatch',
    });
  }, /Insufficient stock/);
});

test('createInvoiceAndDeductStock deducts stock, computes profit margin, and updates customer receivable', () => {
  const base = createTestState();
  const { nextState, invoice } = createInvoiceAndDeductStock(base, {
    customerId: 'c1',
    items: [
      { productId: 'p1', quantity: 4, unitPrice: 65 },
      { productId: 'p2', quantity: 2, unitPrice: 18 },
    ],
    discount: 16,
    paidAmount: 180,
    note: 'Urgent dispatch',
    createdAt: '2026-12-07T12:00:00.000Z',
  });

  // Subtotal = 260 + 36 = 296; Discount = 16 -> Total = 280
  // Cost = 4*40 + 2*12 = 184 -> Profit = 96
  assert.equal(invoice.subtotal, 296);
  assert.equal(invoice.totalAmount, 280);
  assert.equal(invoice.totalCost, 184);
  assert.equal(invoice.profitMargin, 96);
  assert.equal(invoice.paidAmount, 180);
  assert.equal(invoice.dueAmount, 100);
  assert.equal(invoice.status, 'partial');

  // Stock deducted
  assert.equal(nextState.products[0].currentStock, 16);
  assert.equal(nextState.products[1].currentStock, 1);
  assert.equal(nextState.stockMovements.length, 2);

  // Customer opening 100 + invoice 280 - paid 180 = 200 receivable
  const customerBal = calculatePartyBalance(base.parties[0], nextState.ledgerEntries);
  assert.equal(customerBal, 200);

  // Record payment of 100 -> settles invoice due & drops balance to 100
  const afterPayment = recordPartyPayment(nextState, {
    partyId: 'c1',
    amount: 100,
    reference: 'CHK-88',
    note: 'Invoice balance',
  });
  assert.equal(afterPayment.invoices[0].dueAmount, 0);
  assert.equal(afterPayment.invoices[0].status, 'paid');
  assert.equal(calculatePartyBalance(base.parties[0], afterPayment.ledgerEntries), 100);
});

test('computeDashboardKpis summarizes valuation, today sales/purchases, and profit', () => {
  const base = createTestState();
  const { nextState: afterIn } = applyStockMovement(base, {
    productId: 'p2',
    type: 'in',
    quantityDelta: 5,
    unitCost: 12,
    referenceNote: 'Restock',
    timestamp: '2026-12-07T09:00:00.000Z',
  });
  const { nextState: afterSale } = createInvoiceAndDeductStock(afterIn, {
    customerId: 'c1',
    items: [{ productId: 'p1', quantity: 2, unitPrice: 65 }],
    discount: 0,
    paidAmount: 130,
    note: '',
    createdAt: '2026-12-07T14:00:00.000Z',
  });

  const kpis = computeDashboardKpis(afterSale, new Date('2026-12-07T16:00:00.000Z'));
  assert.equal(kpis.totalProducts, 2);
  assert.equal(kpis.todaySales, 130);
  assert.equal(kpis.todayPurchases, 60);
  assert.equal(kpis.grossProfit, 50); // 130 - 80
});

test('CSV round-trip and backup validation work cleanly', () => {
  const base = createTestState();
  const csv = productsToCsv(base.products);
  const parsed = parseProductsCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.products.length, 2);
  assert.equal(parsed.products[0].sku, 'OPX-101');
  assert.equal(validateErpBackup(base), true);
  assert.equal(validateErpBackup({ foo: 'bar' }), false);
});
