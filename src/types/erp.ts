export type NavSection =
  | 'dashboard'
  | 'products'
  | 'inventory'
  | 'accounting'
  | 'parties'
  | 'reports'
  | 'settings'
  | 'xlsx-vault';

export interface StoredXlsxFile {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  note: string;
  uploadedAt: string;
  dataBase64: string;
}

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export type StockMovementType = 'in' | 'out' | 'adjustment';

export type PartyType = 'customer' | 'supplier';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  brand: string;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  currentStock: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface ProductDraft {
  sku: string;
  name: string;
  category: string;
  brand: string;
  unit: string;
  costPrice: string;
  sellingPrice: string;
  currentStock: string;
  reorderLevel: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  unitCost: number;
  totalValue: number;
  partyId?: string;
  partyName?: string;
  referenceNote: string;
  timestamp: string;
}

export interface Party {
  id: string;
  name: string;
  type: PartyType;
  phone: string;
  email: string;
  address: string;
  openingBalance: number;
}

export interface InvoiceItem {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  quantity: number;
  costPrice: number;
  unitPrice: number;
  lineTotal: number;
  lineProfit: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  totalCost: number;
  profitMargin: number;
  paidAmount: number;
  dueAmount: number;
  status: 'paid' | 'partial' | 'unpaid';
  note: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  partyId: string;
  partyName: string;
  partyType: PartyType;
  entryType: 'invoice' | 'purchase' | 'payment_received' | 'payment_made';
  amount: number;
  reference: string;
  note: string;
  timestamp: string;
}

export interface ErpSettings {
  companyName: string;
  currencySymbol: string;
  currencyCode: string;
  showLandingBanner: boolean;
}

export interface ErpState {
  products: Product[];
  stockMovements: StockMovement[];
  parties: Party[];
  invoices: Invoice[];
  ledgerEntries: LedgerEntry[];
  settings: ErpSettings;
}

export interface DashboardKpis {
  totalProducts: number;
  totalUnits: number;
  costValuation: number;
  sellingValuation: number;
  potentialProfitValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  todaySales: number;
  todayPurchases: number;
  totalRevenue: number;
  totalCostOfGoodsSold: number;
  grossProfit: number;
  grossMarginPercent: number;
  totalReceivables: number;
  totalPayables: number;
  netBalance: number;
}
