import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { createSeedData } from '../data/seedData';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type {
  DashboardKpis,
  DispatchStatus,
  ErpSettings,
  ErpState,
  Invoice,
  LedgerEntry,
  NavSection,
  Party,
  Product,
  ProductDraft,
  ProductionBatch,
  StockMovement,
  StockMovementType,
} from '../types/erp';
import {
  applyStockMovement,
  computeDashboardKpis,
  createId,
  createInvoiceAndDeductStock,
  normalizeErpState,
  recordPartyPayment,
  recordProductionBatch,
  type CreateInvoiceInput,
  type RecordProductionBatchInput,
  type StockMovementInput,
} from '../utils/erpLogic';
import {
  checkUserCloudInitialized,
  seedFullErpToCloud,
  syncBulkProductsCreate,
  syncInvoiceBatch,
  syncInvoiceDispatchStatus,
  syncPartyCreate,
  syncPartyDelete,
  syncPaymentBatch,
  syncProductDelete,
  syncProductionBatchWrite,
  syncProductUpsert,
  syncSettingsSave,
  syncStockMovementBatch,
} from '../utils/firestoreSync';

const STORAGE_KEY = 'operix_arabian_glory_erp_v2';
const DRAFT_KEY = 'operix_product_draft_v2';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export interface ToastMessage {
  id: string;
  title: string;
  tone: 'success' | 'error' | 'info';
}

export const EMPTY_PRODUCT_DRAFT: ProductDraft = {
  sku: '',
  moldNo: '',
  name: '',
  itemType: 'finished_good',
  category: 'Molded Crates',
  materialGrade: '',
  brand: 'Arabian Glory',
  unitWeight: '',
  weightUnit: 'g',
  unit: 'Pcs',
  costPrice: '',
  sellingPrice: '',
  currentStock: '',
  reorderLevel: '50',
};

function loadInitialState(): ErpState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const normalized = normalizeErpState(JSON.parse(raw));
      if (normalized) return normalized;
    }
  } catch {
    // Fallback to Arabian Glory Factory seed data
  }
  return createSeedData();
}

function loadDraft(): ProductDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProductDraft>;
    if (parsed && typeof parsed === 'object') {
      return { ...EMPTY_PRODUCT_DRAFT, ...parsed };
    }
  } catch {
    // ignore
  }
  return null;
}

function toIsoString(val: unknown): string {
  if (typeof val === 'string' && val) return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

interface ErpContextValue {
  state: ErpState;
  kpis: DashboardKpis;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  isQuickAddOpen: boolean;
  openQuickAdd: (editingProduct?: Product | null) => void;
  closeQuickAdd: () => void;
  editingProduct: Product | null;
  productDraft: ProductDraft | null;
  saveProductDraft: (draft: ProductDraft) => void;
  clearProductDraft: () => void;
  saveProduct: (data: Omit<Product, 'id' | 'updatedAt'>, existingId?: string) => void;
  deleteProduct: (id: string) => void;
  importProductsBulk: (rows: Omit<Product, 'id' | 'updatedAt'>[]) => number;
  recordStockMovement: (input: StockMovementInput) => void;
  recordProduction: (input: RecordProductionBatchInput) => ProductionBatch;
  createInvoice: (input: CreateInvoiceInput) => Invoice;
  updateInvoiceDispatchStatus: (invoiceId: string, status: DispatchStatus) => void;
  addParty: (party: Omit<Party, 'id'>) => Party;
  deleteParty: (id: string) => void;
  addPartyPayment: (input: { partyId: string; amount: number; reference: string; note: string }) => void;
  updateSettings: (partial: Partial<ErpSettings>) => void;
  restoreBackup: (backup: ErpState) => void;
  resetToDemoData: () => void;
  toasts: ToastMessage[];
  notify: (title: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  quickRestockProductId: string | null;
  setQuickRestockProductId: (id: string | null) => void;
  quickMovementDefaults: { productId: string; type: StockMovementType } | null;
  setQuickMovementDefaults: (v: { productId: string; type: StockMovementType } | null) => void;
  firebaseUser: User | null;
  authReady: boolean;
  cloudStatus: CloudSyncStatus;
  signInWithGoogle: () => Promise<void>;
  signOutGoogle: () => Promise<void>;
  pushLocalToCloud: () => Promise<void>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ErpState>(loadInitialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productDraft, setProductDraft] = useState<ProductDraft | null>(loadDraft);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [quickRestockProductId, setQuickRestockProductId] = useState<string | null>(null);
  const [quickMovementDefaults, setQuickMovementDefaults] = useState<{
    productId: string;
    type: StockMovementType;
  } | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('local');

  useEffect(() => {
    const persist = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stateRef.current));
      } catch {
        // Ignore quota issues cleanly
      }
    };
    const timer = window.setTimeout(persist, 260);
    window.addEventListener('pagehide', persist);
    window.addEventListener('beforeunload', persist);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', persist);
      window.removeEventListener('beforeunload', persist);
    };
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((title: string, tone: ToastMessage['tone'] = 'success') => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setCloudStatus('local');
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.emailVerified ? firebaseUser.uid : null;

  useEffect(() => {
    if (!authReady || !uid) return;

    let cancelled = false;
    const unsubscribers: Array<() => void> = [];

    const startSync = async () => {
      setCloudStatus('syncing');
      try {
        const initialized = await checkUserCloudInitialized(uid);
        if (cancelled) return;
        if (!initialized) {
          await seedFullErpToCloud(uid, stateRef.current);
        }
        if (cancelled) return;

        // 1. Settings listener
        const settingsPath = `users/${uid}/meta/settings`;
        unsubscribers.push(
          onSnapshot(
            doc(db, 'users', uid, 'meta', 'settings'),
            (snap) => {
              if (!snap.exists()) return;
              const d = snap.data();
              setState((prev) => ({
                ...prev,
                settings: {
                  companyName: String(d.companyName || prev.settings.companyName),
                  currencySymbol: String(d.currencySymbol || prev.settings.currencySymbol),
                  currencyCode: String(d.currencyCode || prev.settings.currencyCode),
                  showLandingBanner: Boolean(d.showLandingBanner),
                },
              }));
              setCloudStatus('synced');
            },
            (err) => {
              setCloudStatus('error');
              handleFirestoreError(err, OperationType.GET, settingsPath);
            }
          )
        );

        // 2. Products listener
        const prodPath = `users/${uid}/products`;
        unsubscribers.push(
          onSnapshot(
            query(collection(db, prodPath), where('ownerId', '==', uid), limit(200)),
            (snap) => {
              const products: Product[] = snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  sku: String(data.sku || ''),
                  moldNo: String(data.moldNo || ''),
                  name: String(data.name || ''),
                  itemType:
                    data.itemType === 'raw_material' ? 'raw_material' : 'finished_good',
                  category: String(data.category || 'General'),
                  materialGrade: String(data.materialGrade || ''),
                  brand: String(data.brand || 'Arabian Glory'),
                  unitWeight: Number(data.unitWeight || 0),
                  weightUnit: data.weightUnit === 'kg' ? 'kg' : 'g',
                  unit: String(data.unit || 'Pcs'),
                  costPrice: Number(data.costPrice || 0),
                  sellingPrice: Number(data.sellingPrice || 0),
                  currentStock: Number(data.currentStock || 0),
                  reorderLevel: Number(data.reorderLevel || 0),
                  updatedAt: toIsoString(data.updatedAt),
                };
              });
              setState((prev) => ({ ...prev, products }));
              setCloudStatus('synced');
            },
            (err) => {
              setCloudStatus('error');
              handleFirestoreError(err, OperationType.LIST, prodPath);
            }
          )
        );

        // 3. Stock movements listener
        const movPath = `users/${uid}/stockMovements`;
        unsubscribers.push(
          onSnapshot(
            query(collection(db, movPath), where('ownerId', '==', uid), limit(200)),
            (snap) => {
              const stockMovements: StockMovement[] = snap.docs
                .map((d) => {
                  const data = d.data();
                  return {
                    id: d.id,
                    productId: String(data.productId || ''),
                    productName: String(data.productName || ''),
                    sku: String(data.sku || ''),
                    moldNo: String(data.moldNo || ''),
                    type: (data.type as StockMovementType) || 'in',
                    categoryTag:
                      (data.categoryTag as StockMovement['categoryTag']) || 'adjustment',
                    shift: data.shift === 'Night' ? ('Night' as const) : ('Morning' as const),
                    batchNo: String(data.batchNo || ''),
                    quantityDelta: Number(data.quantityDelta || 0),
                    previousStock: Number(data.previousStock || 0),
                    newStock: Number(data.newStock || 0),
                    unitCost: Number(data.unitCost || 0),
                    totalValue: Number(data.totalValue || 0),
                    partyId: data.partyId ? String(data.partyId) : undefined,
                    partyName: data.partyName ? String(data.partyName) : undefined,
                    referenceNote: String(data.referenceNote || ''),
                    timestamp: String(data.timestamp || toIsoString(data.createdAt)),
                  };
                })
                .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
              setState((prev) => ({ ...prev, stockMovements }));
              setCloudStatus('synced');
            },
            (err) => {
              setCloudStatus('error');
              handleFirestoreError(err, OperationType.LIST, movPath);
            }
          )
        );

        // 4. Production batches listener
        const batchPath = `users/${uid}/productionBatches`;
        unsubscribers.push(
          onSnapshot(
            query(collection(db, batchPath), where('ownerId', '==', uid), limit(200)),
            (snap) => {
              const productionBatches: ProductionBatch[] = snap.docs
                .map((d) => {
                  const data = d.data();
                  return {
                    id: d.id,
                    batchNumber: String(data.batchNumber || ''),
                    timestamp: String(data.timestamp || toIsoString(data.createdAt)),
                    shift: data.shift === 'Night' ? ('Night' as const) : ('Morning' as const),
                    machineNo: String(data.machineNo || ''),
                    operatorName: String(data.operatorName || ''),
                    moldNo: String(data.moldNo || ''),
                    rawMaterialId: String(data.rawMaterialId || ''),
                    rawMaterialName: String(data.rawMaterialName || ''),
                    rawMaterialSku: String(data.rawMaterialSku || ''),
                    rawMaterialUnit: String(data.rawMaterialUnit || 'Kg'),
                    rawUsedQty: Number(data.rawUsedQty || 0),
                    finishedProductId: String(data.finishedProductId || ''),
                    finishedProductName: String(data.finishedProductName || ''),
                    finishedProductSku: String(data.finishedProductSku || ''),
                    finishedProductUnit: String(data.finishedProductUnit || 'Pcs'),
                    producedQty: Number(data.producedQty || 0),
                    wastageKg: Number(data.wastageKg || 0),
                    note: String(data.note || ''),
                  };
                })
                .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
              setState((prev) => ({ ...prev, productionBatches }));
              setCloudStatus('synced');
            },
            (err) => {
              setCloudStatus('error');
              handleFirestoreError(err, OperationType.LIST, batchPath);
            }
          )
        );

        // 5. Parties listener
        const partyPath = `users/${uid}/parties`;
        unsubscribers.push(
          onSnapshot(
            query(collection(db, partyPath), where('ownerId', '==', uid), limit(200)),
            (snap) => {
              const parties: Party[] = snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  name: String(data.name || ''),
                  type: (data.type === 'supplier' ? 'supplier' : 'customer') as Party['type'],
                  phone: String(data.phone || ''),
                  email: String(data.email || ''),
                  address: String(data.address || ''),
                  openingBalance: Number(data.openingBalance || 0),
                };
              });
              setState((prev) => ({ ...prev, parties }));
              setCloudStatus('synced');
            },
            (err) => {
              setCloudStatus('error');
              handleFirestoreError(err, OperationType.LIST, partyPath);
            }
          )
        );

        // 6. Invoices listener
        const invPath = `users/${uid}/invoices`;
        unsubscribers.push(
          onSnapshot(
            query(collection(db, invPath), where('ownerId', '==', uid), limit(200)),
            (snap) => {
              const invoices: Invoice[] = snap.docs
                .map((d) => {
                  const data = d.data();
                  return {
                    id: d.id,
                    invoiceNumber: String(data.invoiceNumber || ''),
                    customerId: String(data.customerId || ''),
                    customerName: String(data.customerName || ''),
                    items: Array.isArray(data.items) ? data.items : [],
                    subtotal: Number(data.subtotal || 0),
                    discount: Number(data.discount || 0),
                    totalAmount: Number(data.totalAmount || 0),
                    totalCost: Number(data.totalCost || 0),
                    profitMargin: Number(data.profitMargin || 0),
                    paidAmount: Number(data.paidAmount || 0),
                    dueAmount: Number(data.dueAmount || 0),
                    status: (data.status as Invoice['status']) || 'unpaid',
                    dispatchStatus: (data.dispatchStatus as DispatchStatus) || 'delivered',
                    note: String(data.note || ''),
                    createdAt: String(data.createdAtClient || toIsoString(data.createdAt)),
                  };
                })
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
              setState((prev) => ({ ...prev, invoices }));
              setCloudStatus('synced');
            },
            (err) => {
              setCloudStatus('error');
              handleFirestoreError(err, OperationType.LIST, invPath);
            }
          )
        );

        // 7. Ledger entries listener
        const ledPath = `users/${uid}/ledgerEntries`;
        unsubscribers.push(
          onSnapshot(
            query(collection(db, ledPath), where('ownerId', '==', uid), limit(200)),
            (snap) => {
              const ledgerEntries: LedgerEntry[] = snap.docs
                .map((d) => {
                  const data = d.data();
                  return {
                    id: d.id,
                    partyId: String(data.partyId || ''),
                    partyName: String(data.partyName || ''),
                    partyType: (data.partyType === 'supplier' ? 'supplier' : 'customer') as Party['type'],
                    entryType: data.entryType as LedgerEntry['entryType'],
                    amount: Number(data.amount || 0),
                    reference: String(data.reference || ''),
                    note: String(data.note || ''),
                    timestamp: String(data.timestamp || toIsoString(data.createdAt)),
                  };
                })
                .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
              setState((prev) => ({ ...prev, ledgerEntries }));
              setCloudStatus('synced');
            },
            (err) => {
              setCloudStatus('error');
              handleFirestoreError(err, OperationType.LIST, ledPath);
            }
          )
        );
      } catch (error) {
        setCloudStatus('error');
        console.error('Firebase sync initialization error:', error);
      }
    };

    void startSync();

    return () => {
      cancelled = true;
      for (const unsub of unsubscribers) {
        unsub();
      }
    };
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      notify(`Connected to Firebase as ${cred.user.email || cred.user.displayName}`, 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google sign-in failed';
      notify(msg, 'error');
    }
  }, [notify]);

  const signOutGoogle = useCallback(async () => {
    await signOut(auth);
    setCloudStatus('local');
    notify('Disconnected from Firebase Cloud Sync (local mode active)', 'info');
  }, [notify]);

  const pushLocalToCloud = useCallback(async () => {
    if (!uid) {
      notify('Connect with Google first to sync to Firebase.', 'info');
      return;
    }
    setCloudStatus('syncing');
    await seedFullErpToCloud(uid, stateRef.current);
    setCloudStatus('synced');
    notify('Synced Arabian Glory Factory data to Firebase Firestore', 'success');
  }, [notify, uid]);

  const openQuickAdd = useCallback((productToEdit?: Product | null) => {
    setEditingProduct(productToEdit ?? null);
    setIsQuickAddOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setIsQuickAddOpen(false);
    setEditingProduct(null);
  }, []);

  const saveProductDraft = useCallback((draft: ProductDraft) => {
    setProductDraft(draft);
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }, []);

  const clearProductDraft = useCallback(() => {
    setProductDraft(null);
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  }, []);

  const saveProduct = useCallback(
    (data: Omit<Product, 'id' | 'updatedAt'>, existingId?: string) => {
      const now = new Date().toISOString();
      if (existingId) {
        const updated: Product = { ...data, id: existingId, updatedAt: now };
        setState((prev) => ({
          ...prev,
          products: prev.products.map((p) => (p.id === existingId ? updated : p)),
        }));
        if (uid) void syncProductUpsert(uid, updated, false);
        notify(`Updated "${data.name}"`, 'success');
      } else {
        const newProduct: Product = {
          ...data,
          id: createId('prod'),
          updatedAt: now,
        };
        const openingMov: StockMovement | null =
          newProduct.currentStock > 0
            ? {
                id: createId('mov'),
                productId: newProduct.id,
                productName: newProduct.name,
                sku: newProduct.sku,
                moldNo: newProduct.moldNo || '',
                type: 'in',
                categoryTag: newProduct.itemType === 'raw_material' ? 'grn' : 'production_output',
                shift: 'Morning',
                batchNo: 'OPENING',
                quantityDelta: newProduct.currentStock,
                previousStock: 0,
                newStock: newProduct.currentStock,
                unitCost: newProduct.costPrice,
                totalValue:
                  Math.round(newProduct.currentStock * newProduct.costPrice * 100) / 100,
                referenceNote: 'Initial opening factory stock',
                timestamp: now,
              }
            : null;

        setState((prev) => ({
          ...prev,
          products: [newProduct, ...prev.products],
          stockMovements: openingMov ? [openingMov, ...prev.stockMovements] : prev.stockMovements,
        }));
        clearProductDraft();
        if (uid) {
          void syncProductUpsert(uid, newProduct, true);
          if (openingMov) {
            void syncStockMovementBatch(uid, openingMov, newProduct);
          }
        }
        notify(`Added "${data.name}" to catalog`, 'success');
      }
    },
    [clearProductDraft, notify, uid]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const target = stateRef.current.products.find((p) => p.id === id);
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      if (uid) void syncProductDelete(uid, id);
      if (target) notify(`Removed "${target.name}"`, 'info');
    },
    [notify, uid]
  );

  const importProductsBulk = useCallback(
    (rows: Omit<Product, 'id' | 'updatedAt'>[]): number => {
      const now = new Date().toISOString();
      const newOnes: Product[] = rows.map((row) => ({
        ...row,
        id: createId('prod'),
        updatedAt: now,
      }));
      setState((prev) => ({
        ...prev,
        products: [...newOnes, ...prev.products],
      }));
      if (uid) void syncBulkProductsCreate(uid, newOnes);
      notify(`Imported ${newOnes.length} items into catalog`, 'success');
      return newOnes.length;
    },
    [notify, uid]
  );

  const recordStockMovement = useCallback(
    (input: StockMovementInput) => {
      const prevLedgerCount = stateRef.current.ledgerEntries.length;
      const { nextState, movement } = applyStockMovement(stateRef.current, input);
      setState(nextState);
      if (uid) {
        const updatedProduct = nextState.products.find((p) => p.id === movement.productId)!;
        const addedLedger =
          nextState.ledgerEntries.length > prevLedgerCount
            ? nextState.ledgerEntries[0]
            : undefined;
        void syncStockMovementBatch(uid, movement, updatedProduct, addedLedger);
      }
      notify('Stock ledger entry recorded', 'success');
    },
    [notify, uid]
  );

  const recordProduction = useCallback(
    (input: RecordProductionBatchInput): ProductionBatch => {
      const res = recordProductionBatch(stateRef.current, input);
      setState(res.nextState);
      if (uid) {
        const updatedRaw = res.nextState.products.find((p) => p.id === res.batch.rawMaterialId)!;
        const updatedFinished = res.nextState.products.find(
          (p) => p.id === res.batch.finishedProductId
        )!;
        void syncProductionBatchWrite(
          uid,
          res.batch,
          res.rawMovement,
          res.finishedMovement,
          updatedRaw,
          updatedFinished
        );
      }
      notify(
        `Batch ${res.batch.batchNumber} logged (+${res.batch.producedQty} ${res.batch.finishedProductUnit})`,
        'success'
      );
      return res.batch;
    },
    [notify, uid]
  );

  const createInvoice = useCallback(
    (input: CreateInvoiceInput): Invoice => {
      const prevMovCount = stateRef.current.stockMovements.length;
      const prevLedCount = stateRef.current.ledgerEntries.length;
      const res = createInvoiceAndDeductStock(stateRef.current, input);
      setState(res.nextState);
      if (uid) {
        const touchedIds = new Set(res.invoice.items.map((i) => i.productId));
        const updatedProducts = res.nextState.products.filter((p) => touchedIds.has(p.id));
        const newMovements = res.nextState.stockMovements.slice(
          0,
          res.nextState.stockMovements.length - prevMovCount
        );
        const newLedgerEntries = res.nextState.ledgerEntries.slice(
          0,
          res.nextState.ledgerEntries.length - prevLedCount
        );
        void syncInvoiceBatch(uid, res.invoice, updatedProducts, newMovements, newLedgerEntries);
      }
      notify(`Delivery Note ${res.invoice.invoiceNumber} issued`, 'success');
      return res.invoice;
    },
    [notify, uid]
  );

  const updateInvoiceDispatchStatus = useCallback(
    (invoiceId: string, status: DispatchStatus) => {
      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.id === invoiceId ? { ...inv, dispatchStatus: status } : inv
        ),
      }));
      if (uid) void syncInvoiceDispatchStatus(uid, invoiceId, status);
      notify(`Dispatch status updated to ${status}`, 'success');
    },
    [notify, uid]
  );

  const addParty = useCallback(
    (party: Omit<Party, 'id'>): Party => {
      const created: Party = { ...party, id: createId(party.type === 'customer' ? 'cust' : 'sup') };
      setState((prev) => ({
        ...prev,
        parties: [created, ...prev.parties],
      }));
      if (uid) void syncPartyCreate(uid, created);
      notify(`Added ${party.type === 'customer' ? 'buyer' : 'supplier'}: ${party.name}`, 'success');
      return created;
    },
    [notify, uid]
  );

  const deleteParty = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        parties: prev.parties.filter((p) => p.id !== id),
      }));
      if (uid) void syncPartyDelete(uid, id);
      notify('Contact removed', 'info');
    },
    [notify, uid]
  );

  const addPartyPayment = useCallback(
    (input: { partyId: string; amount: number; reference: string; note: string }) => {
      const prev = stateRef.current;
      const next = recordPartyPayment(prev, input);
      setState(next);
      if (uid) {
        const newLedger = next.ledgerEntries[0];
        const settledInvoices = next.invoices.filter((inv, idx) => {
          const oldInv = prev.invoices[idx];
          return oldInv && (oldInv.paidAmount !== inv.paidAmount || oldInv.status !== inv.status);
        });
        void syncPaymentBatch(uid, newLedger, settledInvoices);
      }
      notify('Payment recorded in ledger', 'success');
    },
    [notify, uid]
  );

  const updateSettings = useCallback(
    (partial: Partial<ErpSettings>) => {
      const merged = { ...stateRef.current.settings, ...partial };
      setState((prev) => ({
        ...prev,
        settings: merged,
      }));
      if (uid) void syncSettingsSave(uid, merged);
      notify('Settings updated', 'success');
    },
    [notify, uid]
  );

  const restoreBackup = useCallback(
    (backup: ErpState) => {
      const normalized = normalizeErpState(backup);
      if (!normalized) {
        notify('Invalid backup format', 'error');
        return;
      }
      setState(normalized);
      if (uid) void seedFullErpToCloud(uid, normalized);
      notify('Backup restored successfully', 'success');
    },
    [notify, uid]
  );

  const resetToDemoData = useCallback(() => {
    const fresh = createSeedData();
    setState(fresh);
    clearProductDraft();
    if (uid) void seedFullErpToCloud(uid, fresh);
    notify('Workspace reset to Arabian Glory Factory seed data', 'info');
  }, [clearProductDraft, notify, uid]);

  const kpis = useMemo(() => computeDashboardKpis(state), [state]);

  const value = useMemo<ErpContextValue>(
    () => ({
      state,
      kpis,
      activeSection,
      setActiveSection,
      globalSearch,
      setGlobalSearch,
      isQuickAddOpen,
      openQuickAdd,
      closeQuickAdd,
      editingProduct,
      productDraft,
      saveProductDraft,
      clearProductDraft,
      saveProduct,
      deleteProduct,
      importProductsBulk,
      recordStockMovement,
      recordProduction,
      createInvoice,
      updateInvoiceDispatchStatus,
      addParty,
      deleteParty,
      addPartyPayment,
      updateSettings,
      restoreBackup,
      resetToDemoData,
      toasts,
      notify,
      dismissToast,
      quickRestockProductId,
      setQuickRestockProductId,
      quickMovementDefaults,
      setQuickMovementDefaults,
      firebaseUser,
      authReady,
      cloudStatus,
      signInWithGoogle,
      signOutGoogle,
      pushLocalToCloud,
    }),
    [
      state,
      kpis,
      activeSection,
      globalSearch,
      isQuickAddOpen,
      openQuickAdd,
      closeQuickAdd,
      editingProduct,
      productDraft,
      saveProductDraft,
      clearProductDraft,
      saveProduct,
      deleteProduct,
      importProductsBulk,
      recordStockMovement,
      recordProduction,
      createInvoice,
      updateInvoiceDispatchStatus,
      addParty,
      deleteParty,
      addPartyPayment,
      updateSettings,
      restoreBackup,
      resetToDemoData,
      toasts,
      notify,
      dismissToast,
      quickRestockProductId,
      quickMovementDefaults,
      firebaseUser,
      authReady,
      cloudStatus,
      signInWithGoogle,
      signOutGoogle,
      pushLocalToCloud,
    ]
  );

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used within ErpProvider');
  return ctx;
}
