import type {
  DashboardKpis,
  DispatchStatus,
  ErpState,
  Invoice,
  InvoiceItem,
  LedgerEntry,
  MovementCategoryTag,
  Party,
  Product,
  ProductType,
  ProductionBatch,
  ShiftType,
  StockMovement,
  StockMovementType,
  StockStatus,
  WeightUnit,
} from '../types/erp';

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getStockStatus(product: Pick<Product, 'currentStock' | 'reorderLevel'>): StockStatus {
  if (product.currentStock <= 0) {
    return 'out_of_stock';
  }
  if (product.currentStock <= product.reorderLevel) {
    return 'low_stock';
  }
  return 'in_stock';
}

export function getStockStatusLabel(status: StockStatus): string {
  switch (status) {
    case 'out_of_stock':
      return 'Out of Stock';
    case 'low_stock':
      return 'Low Stock';
    case 'in_stock':
      return 'In Stock';
  }
}

export function formatCurrency(amount: number, symbol = 'SAR '): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const absFormatted = Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safe < 0 ? `-${symbol}${absFormatted}` : `${symbol}${absFormatted}`;
}

export function isSameDay(isoA: string, referenceDate: Date): boolean {
  const d = new Date(isoA);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === referenceDate.getFullYear() &&
    d.getMonth() === referenceDate.getMonth() &&
    d.getDate() === referenceDate.getDate()
  );
}

export function calculatePartyBalance(
  party: Party,
  ledgerEntries: LedgerEntry[]
): number {
  let balance = party.openingBalance;
  for (const entry of ledgerEntries) {
    if (entry.partyId !== party.id) continue;
    if (party.type === 'customer') {
      if (entry.entryType === 'invoice') balance += entry.amount;
      if (entry.entryType === 'payment_received') balance -= entry.amount;
    } else {
      if (entry.entryType === 'purchase') balance += entry.amount;
      if (entry.entryType === 'payment_made') balance -= entry.amount;
    }
  }
  return Math.round(balance * 100) / 100;
}

export function computeRawMaterialWeightKg(product: Product): number {
  const qty = Math.max(0, product.currentStock);
  const unitLower = product.unit.toLowerCase();
  if (unitLower === 'kg') return qty;
  if (unitLower === 'ton') return qty * 1000;
  const perUnitKg =
    product.weightUnit === 'kg'
      ? Math.max(0, product.unitWeight || 0)
      : Math.max(0, product.unitWeight || 0) / 1000;
  return qty * (perUnitKg || 1);
}

export function computeDashboardKpis(
  state: ErpState,
  referenceDate: Date = new Date()
): DashboardKpis {
  let finishedGoodsCount = 0;
  let finishedGoodsUnits = 0;
  let rawMaterialCount = 0;
  let rawMaterialKg = 0;
  let totalUnits = 0;
  let costValuation = 0;
  let sellingValuation = 0;
  let rawMaterialValue = 0;
  let finishedGoodsValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const product of state.products) {
    const qty = Math.max(0, product.currentStock);
    const itemCostVal = qty * product.costPrice;
    const itemSellVal = qty * product.sellingPrice;

    totalUnits += qty;
    costValuation += itemCostVal;
    sellingValuation += itemSellVal;

    if (product.itemType === 'raw_material') {
      rawMaterialCount += 1;
      rawMaterialKg += computeRawMaterialWeightKg(product);
      rawMaterialValue += itemCostVal;
    } else {
      finishedGoodsCount += 1;
      finishedGoodsUnits += qty;
      finishedGoodsValue += itemCostVal;
    }

    const status = getStockStatus(product);
    if (status === 'low_stock') lowStockCount += 1;
    if (status === 'out_of_stock') {
      outOfStockCount += 1;
      lowStockCount += 1;
    }
  }

  let todaySales = 0;
  let totalRevenue = 0;
  let totalCostOfGoodsSold = 0;
  let pendingDispatchCount = 0;
  let pendingDispatchValue = 0;

  for (const inv of state.invoices) {
    totalRevenue += inv.totalAmount;
    totalCostOfGoodsSold += inv.totalCost;
    if (isSameDay(inv.createdAt, referenceDate)) {
      todaySales += inv.totalAmount;
    }
    if ((inv.dispatchStatus || 'delivered') !== 'delivered') {
      pendingDispatchCount += 1;
      pendingDispatchValue += inv.totalAmount;
    }
  }

  let todayPurchases = 0;
  for (const mov of state.stockMovements) {
    if (
      mov.type === 'in' &&
      mov.categoryTag !== 'production_output' &&
      isSameDay(mov.timestamp, referenceDate)
    ) {
      todayPurchases += mov.totalValue;
    }
  }

  let todayProductionUnits = 0;
  let todayRawConsumedKg = 0;
  let todayWastageKg = 0;
  for (const batch of state.productionBatches || []) {
    if (isSameDay(batch.timestamp, referenceDate)) {
      todayProductionUnits += batch.producedQty;
      todayRawConsumedKg += batch.rawUsedQty;
      todayWastageKg += batch.wastageKg;
    }
  }

  let totalReceivables = 0;
  let totalPayables = 0;
  for (const party of state.parties) {
    const bal = calculatePartyBalance(party, state.ledgerEntries);
    if (party.type === 'customer') {
      totalReceivables += Math.max(0, bal);
    } else {
      totalPayables += Math.max(0, bal);
    }
  }

  const grossProfit = totalRevenue - totalCostOfGoodsSold;
  const grossMarginPercent = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  return {
    totalProducts: state.products.length,
    finishedGoodsCount,
    finishedGoodsUnits,
    rawMaterialCount,
    rawMaterialKg: Math.round(rawMaterialKg * 10) / 10,
    rawMaterialTons: Math.round((rawMaterialKg / 1000) * 100) / 100,
    totalUnits,
    costValuation: Math.round(costValuation * 100) / 100,
    sellingValuation: Math.round(sellingValuation * 100) / 100,
    rawMaterialValue: Math.round(rawMaterialValue * 100) / 100,
    finishedGoodsValue: Math.round(finishedGoodsValue * 100) / 100,
    potentialProfitValue: Math.round((sellingValuation - costValuation) * 100) / 100,
    lowStockCount,
    outOfStockCount,
    todayProductionUnits,
    todayRawConsumedKg: Math.round(todayRawConsumedKg * 10) / 10,
    todayWastageKg: Math.round(todayWastageKg * 10) / 10,
    pendingDispatchCount,
    pendingDispatchValue: Math.round(pendingDispatchValue * 100) / 100,
    todaySales: Math.round(todaySales * 100) / 100,
    todayPurchases: Math.round(todayPurchases * 100) / 100,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalCostOfGoodsSold: Math.round(totalCostOfGoodsSold * 100) / 100,
    grossProfit: Math.round(grossProfit * 100) / 100,
    grossMarginPercent: Math.round(grossMarginPercent * 10) / 10,
    totalReceivables: Math.round(totalReceivables * 100) / 100,
    totalPayables: Math.round(totalPayables * 100) / 100,
    netBalance: Math.round((grossProfit + totalReceivables - totalPayables) * 100) / 100,
  };
}

export interface StockMovementInput {
  productId: string;
  type: StockMovementType;
  categoryTag?: MovementCategoryTag;
  shift?: ShiftType;
  batchNo?: string;
  quantityDelta: number;
  unitCost?: number;
  partyId?: string;
  referenceNote: string;
  timestamp?: string;
}

export function applyStockMovement(
  state: ErpState,
  input: StockMovementInput
): { nextState: ErpState; movement: StockMovement } {
  const productIndex = state.products.findIndex((p) => p.id === input.productId);
  if (productIndex === -1) {
    throw new Error('Selected item not found.');
  }

  const product = state.products[productIndex];
  const rawDelta = Number(input.quantityDelta);
  if (!Number.isFinite(rawDelta) || rawDelta === 0) {
    throw new Error('Quantity change must be a non-zero number.');
  }

  let effectiveDelta = rawDelta;
  if (input.type === 'in') {
    effectiveDelta = Math.abs(rawDelta);
  } else if (input.type === 'out') {
    effectiveDelta = -Math.abs(rawDelta);
  }

  const previousStock = product.currentStock;
  const newStock = Math.round((previousStock + effectiveDelta) * 100) / 100;
  if (newStock < 0) {
    throw new Error(
      `Insufficient stock for ${product.name}. Available: ${previousStock} ${product.unit}.`
    );
  }

  const timestamp = input.timestamp || new Date().toISOString();
  const unitCost =
    input.unitCost !== undefined && Number.isFinite(input.unitCost) && input.unitCost >= 0
      ? input.unitCost
      : product.costPrice;
  const totalValue = Math.round(Math.abs(effectiveDelta) * unitCost * 100) / 100;

  const party = input.partyId
    ? state.parties.find((p) => p.id === input.partyId)
    : undefined;

  const categoryTag: MovementCategoryTag =
    input.categoryTag ||
    (input.type === 'in' ? 'grn' : input.type === 'out' ? 'dispatch' : 'scrap');
  const shift: ShiftType = input.shift || 'Morning';
  const batchNo = input.batchNo?.trim() || `${categoryTag.toUpperCase().slice(0, 3)}-${Date.now().toString().slice(-4)}`;

  const updatedProduct: Product = {
    ...product,
    currentStock: newStock,
    costPrice: input.type === 'in' && input.unitCost !== undefined ? unitCost : product.costPrice,
    updatedAt: timestamp,
  };

  const movement: StockMovement = {
    id: createId('mov'),
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    moldNo: product.moldNo || '',
    type: input.type,
    categoryTag,
    shift,
    batchNo,
    quantityDelta: effectiveDelta,
    previousStock,
    newStock,
    unitCost,
    totalValue,
    partyId: party?.id,
    partyName: party?.name,
    referenceNote: input.referenceNote.trim() || `${input.type.toUpperCase()} entry`,
    timestamp,
  };

  const nextProducts = [...state.products];
  nextProducts[productIndex] = updatedProduct;

  const nextLedgerEntries = [...state.ledgerEntries];
  if (
    input.type === 'in' &&
    categoryTag !== 'production_output' &&
    party &&
    party.type === 'supplier' &&
    totalValue > 0
  ) {
    nextLedgerEntries.unshift({
      id: createId('led'),
      partyId: party.id,
      partyName: party.name,
      partyType: 'supplier',
      entryType: 'purchase',
      amount: totalValue,
      reference: batchNo || movement.referenceNote,
      note: `GRN Inward: ${Math.abs(effectiveDelta)} ${product.unit} ${product.name}`,
      timestamp,
    });
  }

  return {
    movement,
    nextState: {
      ...state,
      products: nextProducts,
      stockMovements: [movement, ...state.stockMovements],
      ledgerEntries: nextLedgerEntries,
    },
  };
}

export interface RecordProductionBatchInput {
  batchNumber: string;
  shift: ShiftType;
  machineNo: string;
  operatorName: string;
  moldNo?: string;
  rawMaterialId: string;
  rawUsedQty: number;
  finishedProductId: string;
  producedQty: number;
  wastageKg: number;
  note: string;
  timestamp?: string;
}

export function recordProductionBatch(
  state: ErpState,
  input: RecordProductionBatchInput
): {
  nextState: ErpState;
  batch: ProductionBatch;
  rawMovement: StockMovement;
  finishedMovement: StockMovement;
} {
  const rawProduct = state.products.find((p) => p.id === input.rawMaterialId);
  const finishedProduct = state.products.find((p) => p.id === input.finishedProductId);

  if (!rawProduct) {
    throw new Error('Select a valid raw material.');
  }
  if (!finishedProduct) {
    throw new Error('Select a valid finished product.');
  }
  if (rawProduct.id === finishedProduct.id) {
    throw new Error('Raw material and finished good must be different items.');
  }

  const rawUsedQty = Number(input.rawUsedQty);
  const producedQty = Number(input.producedQty);
  const wastageKg = Math.max(0, Number(input.wastageKg) || 0);

  if (!Number.isFinite(rawUsedQty) || rawUsedQty <= 0) {
    throw new Error('Raw material used quantity must be greater than zero.');
  }
  if (!Number.isFinite(producedQty) || producedQty <= 0) {
    throw new Error('Produced finished quantity must be greater than zero.');
  }
  if (rawProduct.currentStock < rawUsedQty) {
    throw new Error(
      `Insufficient ${rawProduct.name}. Available: ${rawProduct.currentStock} ${rawProduct.unit}.`
    );
  }

  const timestamp = input.timestamp || new Date().toISOString();
  const batchNumber =
    input.batchNumber.trim() || `BCH-${new Date().getFullYear()}-${String(state.productionBatches.length + 42).padStart(3, '0')}`;
  const moldNo = input.moldNo?.trim() || finishedProduct.moldNo || 'MLD-GEN';

  const afterRawConsume = applyStockMovement(state, {
    productId: rawProduct.id,
    type: 'out',
    categoryTag: 'production_consume',
    shift: input.shift,
    batchNo: batchNumber,
    quantityDelta: -rawUsedQty,
    unitCost: rawProduct.costPrice,
    referenceNote: `Batch ${batchNumber} (${input.machineNo}) consumed for ${finishedProduct.name}`,
    timestamp,
  });

  const afterFinishedOutput = applyStockMovement(afterRawConsume.nextState, {
    productId: finishedProduct.id,
    type: 'in',
    categoryTag: 'production_output',
    shift: input.shift,
    batchNo: batchNumber,
    quantityDelta: producedQty,
    unitCost: finishedProduct.costPrice,
    referenceNote: `Batch ${batchNumber} molded output (${moldNo}${wastageKg > 0 ? ` · Scrap: ${wastageKg} Kg` : ''})`,
    timestamp,
  });

  const batch: ProductionBatch = {
    id: createId('bch'),
    batchNumber,
    timestamp,
    shift: input.shift,
    machineNo: input.machineNo.trim() || 'INJ-M01',
    operatorName: input.operatorName.trim() || 'Plant Operator',
    moldNo,
    rawMaterialId: rawProduct.id,
    rawMaterialName: rawProduct.name,
    rawMaterialSku: rawProduct.sku,
    rawMaterialUnit: rawProduct.unit,
    rawUsedQty,
    finishedProductId: finishedProduct.id,
    finishedProductName: finishedProduct.name,
    finishedProductSku: finishedProduct.sku,
    finishedProductUnit: finishedProduct.unit,
    producedQty,
    wastageKg,
    note: input.note.trim(),
  };

  return {
    batch,
    rawMovement: afterRawConsume.movement,
    finishedMovement: afterFinishedOutput.movement,
    nextState: {
      ...afterFinishedOutput.nextState,
      productionBatches: [batch, ...(afterFinishedOutput.nextState.productionBatches || [])],
    },
  };
}

export interface CreateInvoiceInput {
  customerId: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
  }>;
  discount: number;
  paidAmount: number;
  dispatchStatus?: DispatchStatus;
  shift?: ShiftType;
  note: string;
  createdAt?: string;
}

export function createInvoiceAndDeductStock(
  state: ErpState,
  input: CreateInvoiceInput
): { nextState: ErpState; invoice: Invoice } {
  const customer = state.parties.find(
    (p) => p.id === input.customerId && p.type === 'customer'
  );
  if (!customer) {
    throw new Error('Please select a valid buyer/customer.');
  }
  if (!input.items.length) {
    throw new Error('Add at least one line item to the delivery note / invoice.');
  }

  const timestamp = input.createdAt || new Date().toISOString();
  const invoiceNumber = `DN-${String(state.invoices.length + 1001)}`;
  const shift: ShiftType = input.shift || 'Morning';

  let workingState = state;
  const invoiceItems: InvoiceItem[] = [];
  let subtotal = 0;
  let totalCost = 0;

  const requestedByProduct = new Map<string, number>();
  for (const line of input.items) {
    if (line.quantity <= 0) {
      throw new Error('Item quantity must be greater than zero.');
    }
    requestedByProduct.set(
      line.productId,
      (requestedByProduct.get(line.productId) || 0) + line.quantity
    );
  }
  for (const [productId, reqQty] of requestedByProduct.entries()) {
    const product = workingState.products.find((p) => p.id === productId);
    if (!product) throw new Error('Item in delivery note not found.');
    if (product.currentStock < reqQty) {
      throw new Error(
        `Insufficient stock for ${product.name}. Requested ${reqQty}, available ${product.currentStock} ${product.unit}.`
      );
    }
  }

  for (const line of input.items) {
    const product = workingState.products.find((p) => p.id === line.productId)!;
    const lineTotal = Math.round(line.quantity * line.unitPrice * 100) / 100;
    const lineCost = Math.round(line.quantity * product.costPrice * 100) / 100;
    const lineProfit = Math.round((lineTotal - lineCost) * 100) / 100;

    subtotal += lineTotal;
    totalCost += lineCost;

    invoiceItems.push({
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      unit: product.unit,
      quantity: line.quantity,
      costPrice: product.costPrice,
      unitPrice: line.unitPrice,
      lineTotal,
      lineProfit,
    });

    const moved = applyStockMovement(workingState, {
      productId: product.id,
      type: 'out',
      categoryTag: 'dispatch',
      shift,
      batchNo: invoiceNumber,
      quantityDelta: -line.quantity,
      unitCost: product.costPrice,
      partyId: customer.id,
      referenceNote: `${invoiceNumber} — Dispatch to ${customer.name}`,
      timestamp,
    });
    workingState = moved.nextState;
  }

  const safeDiscount = Math.max(0, Math.min(subtotal, Number(input.discount) || 0));
  const totalAmount = Math.round((subtotal - safeDiscount) * 100) / 100;
  const paidAmount = Math.max(0, Math.min(totalAmount, Number(input.paidAmount) || 0));
  const dueAmount = Math.round((totalAmount - paidAmount) * 100) / 100;
  const profitMargin = Math.round((totalAmount - totalCost) * 100) / 100;

  let status: Invoice['status'] = 'unpaid';
  if (dueAmount <= 0.005) {
    status = 'paid';
  } else if (paidAmount > 0) {
    status = 'partial';
  }

  const invoice: Invoice = {
    id: createId('inv'),
    invoiceNumber,
    customerId: customer.id,
    customerName: customer.name,
    items: invoiceItems,
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(safeDiscount * 100) / 100,
    totalAmount,
    totalCost: Math.round(totalCost * 100) / 100,
    profitMargin,
    paidAmount: Math.round(paidAmount * 100) / 100,
    dueAmount,
    status,
    dispatchStatus: input.dispatchStatus || 'dispatched',
    note: input.note.trim(),
    createdAt: timestamp,
  };

  const newLedgerEntries: LedgerEntry[] = [...workingState.ledgerEntries];
  if (paidAmount > 0) {
    newLedgerEntries.unshift({
      id: createId('led'),
      partyId: customer.id,
      partyName: customer.name,
      partyType: 'customer',
      entryType: 'payment_received',
      amount: Math.round(paidAmount * 100) / 100,
      reference: invoiceNumber,
      note: `Payment received with ${invoiceNumber}`,
      timestamp,
    });
  }
  newLedgerEntries.unshift({
    id: createId('led'),
    partyId: customer.id,
    partyName: customer.name,
    partyType: 'customer',
    entryType: 'invoice',
    amount: totalAmount,
    reference: invoiceNumber,
    note: `Delivery Note / Invoice ${invoiceNumber}`,
    timestamp,
  });

  return {
    invoice,
    nextState: {
      ...workingState,
      invoices: [invoice, ...workingState.invoices],
      ledgerEntries: newLedgerEntries,
    },
  };
}

export function recordPartyPayment(
  state: ErpState,
  input: {
    partyId: string;
    amount: number;
    reference: string;
    note: string;
    timestamp?: string;
  }
): ErpState {
  const party = state.parties.find((p) => p.id === input.partyId);
  if (!party) throw new Error('Party not found.');
  const amount = Math.round((Number(input.amount) || 0) * 100) / 100;
  if (amount <= 0) throw new Error('Payment amount must be greater than zero.');

  const timestamp = input.timestamp || new Date().toISOString();
  const entry: LedgerEntry = {
    id: createId('led'),
    partyId: party.id,
    partyName: party.name,
    partyType: party.type,
    entryType: party.type === 'customer' ? 'payment_received' : 'payment_made',
    amount,
    reference: input.reference.trim() || `PAY-${Date.now().toString().slice(-4)}`,
    note: input.note.trim() || (party.type === 'customer' ? 'Buyer payment received' : 'Supplier payment'),
    timestamp,
  };

  let remainingToSettle = party.type === 'customer' ? amount : 0;
  const updatedInvoices = state.invoices.map((inv) => {
    if (inv.customerId !== party.id || remainingToSettle <= 0 || inv.dueAmount <= 0) {
      return inv;
    }
    const applied = Math.min(inv.dueAmount, remainingToSettle);
    remainingToSettle = Math.round((remainingToSettle - applied) * 100) / 100;
    const paidAmount = Math.round((inv.paidAmount + applied) * 100) / 100;
    const dueAmount = Math.round((inv.totalAmount - paidAmount) * 100) / 100;
    return {
      ...inv,
      paidAmount,
      dueAmount,
      status: dueAmount <= 0.005 ? ('paid' as const) : ('partial' as const),
    };
  });

  return {
    ...state,
    invoices: updatedInvoices,
    ledgerEntries: [entry, ...state.ledgerEntries],
  };
}

export function buildDailyActivitySeries(
  state: ErpState,
  days = 7,
  referenceDate: Date = new Date()
): Array<{
  label: string;
  dateKey: string;
  sales: number;
  purchases: number;
  productionUnits: number;
  rawConsumedKg: number;
  wastageKg: number;
  stockInUnits: number;
  stockOutUnits: number;
}> {
  const result: Array<{
    label: string;
    dateKey: string;
    sales: number;
    purchases: number;
    productionUnits: number;
    rawConsumedKg: number;
    wastageKg: number;
    stockInUnits: number;
    stockOutUnits: number;
  }> = [];

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - i);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    let sales = 0;
    for (const inv of state.invoices) {
      if (isSameDay(inv.createdAt, d)) {
        sales += inv.totalAmount;
      }
    }

    let productionUnits = 0;
    let rawConsumedKg = 0;
    let wastageKg = 0;
    for (const batch of state.productionBatches || []) {
      if (isSameDay(batch.timestamp, d)) {
        productionUnits += batch.producedQty;
        rawConsumedKg += batch.rawUsedQty;
        wastageKg += batch.wastageKg;
      }
    }

    let purchases = 0;
    let stockInUnits = 0;
    let stockOutUnits = 0;
    for (const mov of state.stockMovements) {
      if (isSameDay(mov.timestamp, d)) {
        if (mov.type === 'in') {
          if (mov.categoryTag !== 'production_output') {
            purchases += mov.totalValue;
          }
          stockInUnits += Math.abs(mov.quantityDelta);
        } else if (mov.type === 'out') {
          stockOutUnits += Math.abs(mov.quantityDelta);
        }
      }
    }

    result.push({
      label,
      dateKey,
      sales: Math.round(sales * 100) / 100,
      purchases: Math.round(purchases * 100) / 100,
      productionUnits,
      rawConsumedKg: Math.round(rawConsumedKg * 10) / 10,
      wastageKg: Math.round(wastageKg * 10) / 10,
      stockInUnits,
      stockOutUnits,
    });
  }

  return result;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function productsToCsv(products: Product[]): string {
  const headers = [
    'SKU',
    'MoldNo',
    'Name',
    'ItemType',
    'Category',
    'MaterialGrade',
    'Brand',
    'UnitWeight',
    'WeightUnit',
    'Unit',
    'CostPrice',
    'SellingPrice',
    'CurrentStock',
    'ReorderLevel',
  ];
  const rows = products.map((p) =>
    [
      p.sku,
      p.moldNo || '',
      p.name,
      p.itemType,
      p.category,
      p.materialGrade || '',
      p.brand,
      p.unitWeight ?? 0,
      p.weightUnit || 'g',
      p.unit,
      p.costPrice,
      p.sellingPrice,
      p.currentStock,
      p.reorderLevel,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseProductsCsv(csvText: string): {
  products: Omit<Product, 'id' | 'updatedAt'>[];
  errors: string[];
} {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { products: [], errors: ['CSV must include a header row and at least one item row.'] };
  }

  const headerCells = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
  const idx = (names: string[]) => headerCells.findIndex((h) => names.includes(h));

  const skuIdx = idx(['sku', 'itemcode', 'barcode', 'code']);
  const moldIdx = idx(['moldno', 'moldid', 'mold']);
  const nameIdx = idx(['name', 'itemname', 'productname', 'title']);
  const typeIdx = idx(['itemtype', 'type']);
  const catIdx = idx(['category', 'cat']);
  const gradeIdx = idx(['materialgrade', 'grade', 'color', 'gradecolor']);
  const brandIdx = idx(['brand', 'manufacturer']);
  const weightIdx = idx(['unitweight', 'weight']);
  const weightUnitIdx = idx(['weightunit']);
  const unitIdx = idx(['unit', 'uom']);
  const costIdx = idx(['costprice', 'cost', 'purchaseprice']);
  const sellIdx = idx(['sellingprice', 'sellprice', 'price', 'mrp']);
  const stockIdx = idx(['currentstock', 'stock', 'qty', 'quantity']);
  const reorderIdx = idx(['reorderlevel', 'reorder', 'minstock']);

  if (nameIdx === -1) {
    return { products: [], errors: ['Missing required "Name" column in CSV header.'] };
  }

  const parsed: Omit<Product, 'id' | 'updatedAt'>[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length; r += 1) {
    const cols = splitCsvLine(lines[r]);
    const name = cols[nameIdx]?.trim();
    if (!name) {
      errors.push(`Row ${r + 1}: Item name is empty.`);
      continue;
    }
    const costPrice = Number(cols[costIdx] ?? 0);
    const sellingPrice = Number(cols[sellIdx] ?? 0);
    const currentStock = Number(cols[stockIdx] ?? 0);
    const reorderLevel = Number(cols[reorderIdx] ?? 50);
    const unitWeight = Number(cols[weightIdx] ?? 0);

    if (Number.isNaN(costPrice) || Number.isNaN(sellingPrice) || Number.isNaN(currentStock)) {
      errors.push(`Row ${r + 1} (${name}): Invalid numeric price or stock value.`);
      continue;
    }

    const rawType = (typeIdx >= 0 ? cols[typeIdx] : '').toLowerCase();
    const itemType: ProductType =
      rawType.includes('raw') || rawType === 'raw_material' ? 'raw_material' : 'finished_good';
    const rawWUnit = (weightUnitIdx >= 0 ? cols[weightUnitIdx] : '').toLowerCase();
    const weightUnit: WeightUnit = rawWUnit === 'kg' ? 'kg' : 'g';

    parsed.push({
      sku: (skuIdx >= 0 && cols[skuIdx]) || `AGF-${1000 + r}`,
      moldNo: (moldIdx >= 0 && cols[moldIdx]) || '',
      name,
      itemType,
      category: (catIdx >= 0 && cols[catIdx]) || (itemType === 'raw_material' ? 'Resin & Granules' : 'Molded Crates'),
      materialGrade: (gradeIdx >= 0 && cols[gradeIdx]) || 'Standard Polymer',
      brand: (brandIdx >= 0 && cols[brandIdx]) || 'Arabian Glory',
      unitWeight: Number.isNaN(unitWeight) ? 0 : Math.max(0, unitWeight),
      weightUnit,
      unit: (unitIdx >= 0 && cols[unitIdx]) || (itemType === 'raw_material' ? 'Kg' : 'Pcs'),
      costPrice: Math.max(0, costPrice),
      sellingPrice: Math.max(0, sellingPrice),
      currentStock: Math.max(0, currentStock),
      reorderLevel: Number.isNaN(reorderLevel) ? 50 : Math.max(0, reorderLevel),
    });
  }

  return { products: parsed, errors };
}

export function normalizeErpState(raw: unknown): ErpState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<ErpState>;
  if (
    !Array.isArray(candidate.products) ||
    !Array.isArray(candidate.stockMovements) ||
    !Array.isArray(candidate.parties) ||
    !Array.isArray(candidate.invoices) ||
    !Array.isArray(candidate.ledgerEntries) ||
    typeof candidate.settings !== 'object' ||
    candidate.settings === null
  ) {
    return null;
  }

  return {
    products: candidate.products.map((p) => ({
      ...p,
      moldNo: p.moldNo || '',
      itemType: p.itemType === 'raw_material' ? 'raw_material' : 'finished_good',
      materialGrade: p.materialGrade || p.brand || 'Standard Polymer',
      brand: p.brand || 'Arabian Glory',
      unitWeight: Number(p.unitWeight) || 0,
      weightUnit: p.weightUnit === 'kg' ? 'kg' : 'g',
    })),
    stockMovements: candidate.stockMovements.map((m) => ({
      ...m,
      moldNo: m.moldNo || '',
      categoryTag:
        m.categoryTag ||
        (m.type === 'in' ? 'grn' : m.type === 'out' ? 'dispatch' : 'scrap'),
      shift: m.shift === 'Night' ? 'Night' : 'Morning',
      batchNo: m.batchNo || '',
    })),
    productionBatches: Array.isArray(candidate.productionBatches) ? candidate.productionBatches : [],
    parties: candidate.parties,
    invoices: candidate.invoices.map((inv) => ({
      ...inv,
      dispatchStatus: inv.dispatchStatus || 'delivered',
    })),
    ledgerEntries: candidate.ledgerEntries,
    settings: candidate.settings,
  };
}

export function validateErpBackup(raw: unknown): raw is ErpState {
  return normalizeErpState(raw) !== null;
}
