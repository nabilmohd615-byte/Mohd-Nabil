import type {
  DashboardKpis,
  ErpState,
  Invoice,
  InvoiceItem,
  LedgerEntry,
  Party,
  Product,
  StockMovement,
  StockMovementType,
  StockStatus,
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

export function formatCurrency(amount: number, symbol = '$'): string {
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

export function computeDashboardKpis(
  state: ErpState,
  referenceDate: Date = new Date()
): DashboardKpis {
  let totalUnits = 0;
  let costValuation = 0;
  let sellingValuation = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const product of state.products) {
    const qty = Math.max(0, product.currentStock);
    totalUnits += qty;
    costValuation += qty * product.costPrice;
    sellingValuation += qty * product.sellingPrice;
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

  for (const inv of state.invoices) {
    totalRevenue += inv.totalAmount;
    totalCostOfGoodsSold += inv.totalCost;
    if (isSameDay(inv.createdAt, referenceDate)) {
      todaySales += inv.totalAmount;
    }
  }

  let todayPurchases = 0;
  for (const mov of state.stockMovements) {
    if (mov.type === 'in' && isSameDay(mov.timestamp, referenceDate)) {
      todayPurchases += mov.totalValue;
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
    totalUnits,
    costValuation: Math.round(costValuation * 100) / 100,
    sellingValuation: Math.round(sellingValuation * 100) / 100,
    potentialProfitValue: Math.round((sellingValuation - costValuation) * 100) / 100,
    lowStockCount,
    outOfStockCount,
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
  quantityDelta: number; // positive or negative depending on type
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
    throw new Error('Selected product not found.');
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
  const newStock = previousStock + effectiveDelta;
  if (newStock < 0) {
    throw new Error(`Insufficient stock for ${product.name}. Available: ${previousStock} ${product.unit}.`);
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
    type: input.type,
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
  if (input.type === 'in' && party && party.type === 'supplier' && totalValue > 0) {
    nextLedgerEntries.unshift({
      id: createId('led'),
      partyId: party.id,
      partyName: party.name,
      partyType: 'supplier',
      entryType: 'purchase',
      amount: totalValue,
      reference: movement.referenceNote,
      note: `Stock In: ${Math.abs(effectiveDelta)} ${product.unit} ${product.name}`,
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

export interface CreateInvoiceInput {
  customerId: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
  }>;
  discount: number;
  paidAmount: number;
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
    throw new Error('Please select a valid customer.');
  }
  if (!input.items.length) {
    throw new Error('Add at least one line item to the invoice.');
  }

  const timestamp = input.createdAt || new Date().toISOString();
  const invoiceNumber = `INV-${String(state.invoices.length + 1001)}`;

  let workingState = state;
  const invoiceItems: InvoiceItem[] = [];
  let subtotal = 0;
  let totalCost = 0;

  // Aggregate demand per product first to validate total stock cleanly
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
    if (!product) throw new Error('Product in invoice not found.');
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
      quantityDelta: -line.quantity,
      unitCost: product.costPrice,
      partyId: customer.id,
      referenceNote: `${invoiceNumber} — Sale to ${customer.name}`,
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
    note: `Sales Invoice ${invoiceNumber}`,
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
    note: input.note.trim() || (party.type === 'customer' ? 'Payment received' : 'Supplier payment'),
    timestamp,
  };

  // Also settle oldest unpaid/partial customer invoices in display state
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
  stockInUnits: number;
  stockOutUnits: number;
}> {
  const result: Array<{
    label: string;
    dateKey: string;
    sales: number;
    purchases: number;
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

    let purchases = 0;
    let stockInUnits = 0;
    let stockOutUnits = 0;
    for (const mov of state.stockMovements) {
      if (isSameDay(mov.timestamp, d)) {
        if (mov.type === 'in') {
          purchases += mov.totalValue;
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
    'Name',
    'Category',
    'Brand',
    'Unit',
    'CostPrice',
    'SellingPrice',
    'CurrentStock',
    'ReorderLevel',
  ];
  const rows = products.map((p) =>
    [
      p.sku,
      p.name,
      p.category,
      p.brand,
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
    return { products: [], errors: ['CSV must include a header row and at least one product row.'] };
  }

  const headerCells = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
  const idx = (names: string[]) => headerCells.findIndex((h) => names.includes(h));

  const skuIdx = idx(['sku', 'barcode', 'code']);
  const nameIdx = idx(['name', 'productname', 'title']);
  const catIdx = idx(['category', 'cat']);
  const brandIdx = idx(['brand', 'manufacturer']);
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
      errors.push(`Row ${r + 1}: Product name is empty.`);
      continue;
    }
    const costPrice = Number(cols[costIdx] ?? 0);
    const sellingPrice = Number(cols[sellIdx] ?? 0);
    const currentStock = Number(cols[stockIdx] ?? 0);
    const reorderLevel = Number(cols[reorderIdx] ?? 5);

    if (Number.isNaN(costPrice) || Number.isNaN(sellingPrice) || Number.isNaN(currentStock)) {
      errors.push(`Row ${r + 1} (${name}): Invalid numeric price or stock value.`);
      continue;
    }

    parsed.push({
      sku: (skuIdx >= 0 && cols[skuIdx]) || `SKU-${1000 + r}`,
      name,
      category: (catIdx >= 0 && cols[catIdx]) || 'General',
      brand: (brandIdx >= 0 && cols[brandIdx]) || 'Standard',
      unit: (unitIdx >= 0 && cols[unitIdx]) || 'Pcs',
      costPrice: Math.max(0, costPrice),
      sellingPrice: Math.max(0, sellingPrice),
      currentStock: Math.max(0, currentStock),
      reorderLevel: Number.isNaN(reorderLevel) ? 5 : Math.max(0, reorderLevel),
    });
  }

  return { products: parsed, errors };
}

export function validateErpBackup(raw: unknown): raw is ErpState {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<ErpState>;
  return (
    Array.isArray(candidate.products) &&
    Array.isArray(candidate.stockMovements) &&
    Array.isArray(candidate.parties) &&
    Array.isArray(candidate.invoices) &&
    Array.isArray(candidate.ledgerEntries) &&
    typeof candidate.settings === 'object' &&
    candidate.settings !== null
  );
}
