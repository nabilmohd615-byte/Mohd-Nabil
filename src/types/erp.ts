export type NavSection =
  | 'dashboard'
  | 'products'
  | 'production'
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

export type ProductType = 'raw_material' | 'finished_good';

export type WeightUnit = 'g' | 'kg';

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export type StockMovementType = 'in' | 'out' | 'adjustment';

export type MovementCategoryTag =
  | 'grn'
  | 'production_consume'
  | 'production_output'
  | 'dispatch'
  | 'scrap'
  | 'adjustment';

export type ShiftType = 'Morning' | 'Night';

export type DispatchStatus = 'pending' | 'dispatched' | 'delivered';

export type PartyType = 'customer' | 'supplier';

export interface Product {
  id: string;
  sku: string;
  moldNo: string;
  name: string;
  itemType: ProductType;
  category: string;
  materialGrade: string;
  brand: string;
  unitWeight: number;
  weightUnit: WeightUnit;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  currentStock: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface ProductDraft {
  sku: string;
  moldNo: string;
  name: string;
  itemType: ProductType;
  category: string;
  materialGrade: string;
  brand: string;
  unitWeight: string;
  weightUnit: WeightUnit;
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
  moldNo: string;
  type: StockMovementType;
  categoryTag: MovementCategoryTag;
  shift: ShiftType;
  batchNo: string;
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

export interface ProductionBatch {
  id: string;
  batchNumber: string;
  timestamp: string;
  shift: ShiftType;
  machineNo: string;
  operatorName: string;
  moldNo: string;
  rawMaterialId: string;
  rawMaterialName: string;
  rawMaterialSku: string;
  rawMaterialUnit: string;
  rawUsedQty: number;
  finishedProductId: string;
  finishedProductName: string;
  finishedProductSku: string;
  finishedProductUnit: string;
  producedQty: number;
  wastageKg: number;
  note: string;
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
  dispatchStatus: DispatchStatus;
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
  productionBatches: ProductionBatch[];
  parties: Party[];
  invoices: Invoice[];
  ledgerEntries: LedgerEntry[];
  settings: ErpSettings;
}

export interface DashboardKpis {
  totalProducts: number;
  finishedGoodsCount: number;
  finishedGoodsUnits: number;
  rawMaterialCount: number;
  rawMaterialKg: number;
  rawMaterialTons: number;
  totalUnits: number;
  costValuation: number;
  sellingValuation: number;
  rawMaterialValue: number;
  finishedGoodsValue: number;
  potentialProfitValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  todayProductionUnits: number;
  todayRawConsumedKg: number;
  todayWastageKg: number;
  pendingDispatchCount: number;
  pendingDispatchValue: number;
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
