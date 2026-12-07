import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ErpSettings,
  ErpState,
  Invoice,
  LedgerEntry,
  Party,
  Product,
  StockMovement,
  StoredXlsxFile,
} from '../types/erp';

function clip(val: string | undefined, max: number): string {
  return String(val ?? '').slice(0, max);
}

function cleanProductPayload(uid: string, p: Product, includeCreatedAt: boolean) {
  const base: Record<string, unknown> = {
    ownerId: uid,
    sku: clip(p.sku, 64) || 'OPX-000',
    name: clip(p.name, 160) || 'Unnamed Product',
    category: clip(p.category, 80) || 'General',
    brand: clip(p.brand, 80) || 'Standard',
    unit: clip(p.unit, 24) || 'Pcs',
    costPrice: Math.max(0, Number(p.costPrice) || 0),
    sellingPrice: Math.max(0, Number(p.sellingPrice) || 0),
    currentStock: Math.max(0, Number(p.currentStock) || 0),
    reorderLevel: Math.max(0, Number(p.reorderLevel) || 0),
    updatedAt: serverTimestamp(),
  };
  if (includeCreatedAt) {
    base.createdAt = serverTimestamp();
  }
  return base;
}

function cleanPartyPayload(uid: string, party: Party, includeCreatedAt: boolean) {
  const base: Record<string, unknown> = {
    ownerId: uid,
    name: clip(party.name, 160) || 'Contact',
    type: party.type === 'supplier' ? 'supplier' : 'customer',
    phone: clip(party.phone, 40),
    email: clip(party.email, 160),
    address: clip(party.address, 240),
    openingBalance: Math.max(0, Number(party.openingBalance) || 0),
    updatedAt: serverTimestamp(),
  };
  if (includeCreatedAt) {
    base.createdAt = serverTimestamp();
  }
  return base;
}

function cleanMovementPayload(uid: string, m: StockMovement) {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    productId: clip(m.productId, 128),
    productName: clip(m.productName, 160),
    sku: clip(m.sku, 64),
    type: m.type,
    quantityDelta: Number(m.quantityDelta) || 1,
    previousStock: Math.max(0, Number(m.previousStock) || 0),
    newStock: Math.max(0, Number(m.newStock) || 0),
    unitCost: Math.max(0, Number(m.unitCost) || 0),
    totalValue: Math.max(0, Number(m.totalValue) || 0),
    referenceNote: clip(m.referenceNote, 300),
    timestamp: clip(m.timestamp, 64),
    createdAt: serverTimestamp(),
  };
  if (m.partyId) payload.partyId = clip(m.partyId, 128);
  if (m.partyName) payload.partyName = clip(m.partyName, 160);
  return payload;
}

function cleanInvoicePayload(uid: string, inv: Invoice) {
  const boundedItems = inv.items.slice(0, 50).map((it) => ({
    productId: clip(it.productId, 128),
    productName: clip(it.productName, 160),
    sku: clip(it.sku, 64),
    unit: clip(it.unit, 24),
    quantity: Math.max(0, Number(it.quantity) || 0),
    costPrice: Math.max(0, Number(it.costPrice) || 0),
    unitPrice: Math.max(0, Number(it.unitPrice) || 0),
    lineTotal: Math.max(0, Number(it.lineTotal) || 0),
    lineProfit: Number(it.lineProfit) || 0,
  }));

  return {
    ownerId: uid,
    invoiceNumber: clip(inv.invoiceNumber, 40),
    customerId: clip(inv.customerId, 128),
    customerName: clip(inv.customerName, 160),
    items: boundedItems,
    subtotal: Math.max(0, Number(inv.subtotal) || 0),
    discount: Math.max(0, Number(inv.discount) || 0),
    totalAmount: Math.max(0, Number(inv.totalAmount) || 0),
    totalCost: Math.max(0, Number(inv.totalCost) || 0),
    profitMargin: Number(inv.profitMargin) || 0,
    paidAmount: Math.max(0, Number(inv.paidAmount) || 0),
    dueAmount: Math.max(0, Number(inv.dueAmount) || 0),
    status: inv.status,
    note: clip(inv.note, 300),
    createdAtClient: clip(inv.createdAt, 64),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function cleanLedgerPayload(uid: string, entry: LedgerEntry) {
  return {
    ownerId: uid,
    partyId: clip(entry.partyId, 128),
    partyName: clip(entry.partyName, 160),
    partyType: entry.partyType,
    entryType: entry.entryType,
    amount: Math.max(0.01, Number(entry.amount) || 0.01),
    reference: clip(entry.reference, 120),
    note: clip(entry.note, 300),
    timestamp: clip(entry.timestamp, 64),
    createdAt: serverTimestamp(),
  };
}

export async function checkUserCloudInitialized(uid: string): Promise<boolean> {
  const path = `users/${uid}/meta/settings`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'meta', 'settings'));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function seedFullErpToCloud(uid: string, state: ErpState): Promise<void> {
  const batch = writeBatch(db);
  const settingsRef = doc(db, 'users', uid, 'meta', 'settings');
  batch.set(settingsRef, {
    ownerId: uid,
    companyName: clip(state.settings.companyName, 120) || 'Operix Enterprise',
    currencySymbol: clip(state.settings.currencySymbol, 6) || '$',
    currencyCode: state.settings.currencyCode || 'USD',
    showLandingBanner: Boolean(state.settings.showLandingBanner),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const p of state.products.slice(0, 100)) {
    batch.set(doc(db, 'users', uid, 'products', p.id), cleanProductPayload(uid, p, true));
  }
  for (const party of state.parties.slice(0, 100)) {
    batch.set(doc(db, 'users', uid, 'parties', party.id), cleanPartyPayload(uid, party, true));
  }
  for (const mov of state.stockMovements.slice(0, 100)) {
    batch.set(doc(db, 'users', uid, 'stockMovements', mov.id), cleanMovementPayload(uid, mov));
  }
  for (const inv of state.invoices.slice(0, 100)) {
    batch.set(doc(db, 'users', uid, 'invoices', inv.id), cleanInvoicePayload(uid, inv));
  }
  for (const led of state.ledgerEntries.slice(0, 100)) {
    batch.set(doc(db, 'users', uid, 'ledgerEntries', led.id), cleanLedgerPayload(uid, led));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function syncProductUpsert(
  uid: string,
  product: Product,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}/products/${product.id}`;
  const ref = doc(db, 'users', uid, 'products', product.id);
  try {
    if (isNew) {
      await setDoc(ref, cleanProductPayload(uid, product, true));
    } else {
      await updateDoc(ref, {
        sku: clip(product.sku, 64),
        name: clip(product.name, 160),
        category: clip(product.category, 80),
        brand: clip(product.brand, 80),
        unit: clip(product.unit, 24),
        costPrice: Math.max(0, Number(product.costPrice) || 0),
        sellingPrice: Math.max(0, Number(product.sellingPrice) || 0),
        currentStock: Math.max(0, Number(product.currentStock) || 0),
        reorderLevel: Math.max(0, Number(product.reorderLevel) || 0),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function syncProductDelete(uid: string, productId: string): Promise<void> {
  const path = `users/${uid}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncBulkProductsCreate(uid: string, products: Product[]): Promise<void> {
  const batch = writeBatch(db);
  for (const p of products.slice(0, 200)) {
    batch.set(doc(db, 'users', uid, 'products', p.id), cleanProductPayload(uid, p, true));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/products`);
  }
}

export async function syncStockMovementBatch(
  uid: string,
  movement: StockMovement,
  updatedProduct: Product,
  newLedgerEntry?: LedgerEntry
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'users', uid, 'stockMovements', movement.id),
    cleanMovementPayload(uid, movement)
  );
  batch.update(doc(db, 'users', uid, 'products', updatedProduct.id), {
    currentStock: Math.max(0, Number(updatedProduct.currentStock) || 0),
    costPrice: Math.max(0, Number(updatedProduct.costPrice) || 0),
    updatedAt: serverTimestamp(),
  });
  if (newLedgerEntry) {
    batch.set(
      doc(db, 'users', uid, 'ledgerEntries', newLedgerEntry.id),
      cleanLedgerPayload(uid, newLedgerEntry)
    );
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/stockMovements/${movement.id}`);
  }
}

export async function syncInvoiceBatch(
  uid: string,
  invoice: Invoice,
  updatedProducts: Product[],
  newMovements: StockMovement[],
  newLedgerEntries: LedgerEntry[]
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'invoices', invoice.id), cleanInvoicePayload(uid, invoice));
  for (const p of updatedProducts) {
    batch.update(doc(db, 'users', uid, 'products', p.id), {
      currentStock: Math.max(0, Number(p.currentStock) || 0),
      updatedAt: serverTimestamp(),
    });
  }
  for (const mov of newMovements) {
    batch.set(doc(db, 'users', uid, 'stockMovements', mov.id), cleanMovementPayload(uid, mov));
  }
  for (const led of newLedgerEntries) {
    batch.set(doc(db, 'users', uid, 'ledgerEntries', led.id), cleanLedgerPayload(uid, led));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/invoices/${invoice.id}`);
  }
}

export async function syncPartyCreate(uid: string, party: Party): Promise<void> {
  const path = `users/${uid}/parties/${party.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'parties', party.id), cleanPartyPayload(uid, party, true));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncPartyDelete(uid: string, partyId: string): Promise<void> {
  const path = `users/${uid}/parties/${partyId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'parties', partyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncPaymentBatch(
  uid: string,
  newLedgerEntry: LedgerEntry,
  settledInvoices: Invoice[]
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'users', uid, 'ledgerEntries', newLedgerEntry.id),
    cleanLedgerPayload(uid, newLedgerEntry)
  );
  for (const inv of settledInvoices) {
    batch.update(doc(db, 'users', uid, 'invoices', inv.id), {
      paidAmount: Math.max(0, Number(inv.paidAmount) || 0),
      dueAmount: Math.max(0, Number(inv.dueAmount) || 0),
      status: inv.status,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/ledgerEntries/${newLedgerEntry.id}`);
  }
}

export async function syncSettingsSave(uid: string, settings: ErpSettings): Promise<void> {
  const path = `users/${uid}/meta/settings`;
  try {
    await updateDoc(doc(db, 'users', uid, 'meta', 'settings'), {
      companyName: clip(settings.companyName, 120) || 'Operix Enterprise',
      currencySymbol: clip(settings.currencySymbol, 6) || '$',
      currencyCode: settings.currencyCode || 'USD',
      showLandingBanner: Boolean(settings.showLandingBanner),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncXlsxFileToCloud(
  uid: string,
  record: StoredXlsxFile
): Promise<boolean> {
  if (record.dataBase64.length > 900000) {
    return false;
  }
  const path = `users/${uid}/xlsxVault/${record.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'xlsxVault', record.id), {
      ownerId: uid,
      fileName: clip(record.fileName, 200),
      fileSize: Math.max(0, Number(record.fileSize) || 0),
      mimeType: clip(record.mimeType, 160),
      note: clip(record.note, 240),
      uploadedAt: clip(record.uploadedAt, 64),
      dataBase64: record.dataBase64,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listCloudXlsxFiles(uid: string): Promise<StoredXlsxFile[]> {
  const path = `users/${uid}/xlsxVault`;
  try {
    const q = query(
      collection(db, 'users', uid, 'xlsxVault'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        fileName: String(data.fileName || ''),
        fileSize: Number(data.fileSize || 0),
        mimeType: String(data.mimeType || ''),
        note: String(data.note || ''),
        uploadedAt: String(data.uploadedAt || ''),
        dataBase64: String(data.dataBase64 || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCloudXlsxFile(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/xlsxVault/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'xlsxVault', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
