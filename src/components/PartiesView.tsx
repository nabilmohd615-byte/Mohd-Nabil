import React, { useMemo, useState } from 'react';
import { BookText, CreditCard, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Party, PartyType } from '../types/erp';
import { calculatePartyBalance, formatCurrency } from '../utils/erpLogic';

export function PartiesView() {
  const { state, kpis, globalSearch, addParty, deleteParty, addPartyPayment } = useErp();
  const sym = state.settings.currencySymbol;

  const [typeFilter, setTypeFilter] = useState<'all' | PartyType>('all');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [paymentParty, setPaymentParty] = useState<Party | null>(null);
  const [ledgerParty, setLedgerParty] = useState<Party | null>(null);

  const [newParty, setNewParty] = useState({
    name: '',
    type: 'customer' as PartyType,
    phone: '',
    email: '',
    address: '',
    openingBalance: '0',
  });
  const [partyError, setPartyError] = useState('');

  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState('');

  const partiesWithBalances = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.parties
      .filter((p) => {
        if (typeFilter !== 'all' && p.type !== typeFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q)
        );
      })
      .map((p) => ({
        ...p,
        balance: calculatePartyBalance(p, state.ledgerEntries),
      }));
  }, [globalSearch, state.ledgerEntries, state.parties, typeFilter]);

  const handleAddParty = (e: React.FormEvent) => {
    e.preventDefault();
    setPartyError('');
    if (!newParty.name.trim()) {
      setPartyError('Company / Contact name is required.');
      return;
    }
    const opening = Number(newParty.openingBalance || 0);
    if (!Number.isFinite(opening) || opening < 0) {
      setPartyError('Opening balance must be zero or positive.');
      return;
    }
    addParty({
      name: newParty.name.trim(),
      type: newParty.type,
      phone: newParty.phone.trim(),
      email: newParty.email.trim(),
      address: newParty.address.trim(),
      openingBalance: opening,
    });
    setNewParty({
      name: '',
      type: 'customer',
      phone: '',
      email: '',
      address: '',
      openingBalance: '0',
    });
    setIsAddOpen(false);
  };

  const handleOpenPayment = (party: Party & { balance: number }) => {
    setPaymentParty(party);
    setPayAmount(party.balance > 0 ? String(party.balance) : '');
    setPayRef(`PAY-${Date.now().toString().slice(-4)}`);
    setPayNote(party.type === 'customer' ? 'Buyer transfer / receipt' : 'Raw material supplier payment');
    setPayError('');
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentParty) return;
    setPayError('');
    try {
      addPartyPayment({
        partyId: paymentParty.id,
        amount: Number(payAmount),
        reference: payRef,
        note: payNote,
      });
      setPaymentParty(null);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Unable to record payment.');
    }
  };

  const selectedPartyEntries = useMemo(() => {
    if (!ledgerParty) return [];
    return state.ledgerEntries.filter((e) => e.partyId === ledgerParty.id);
  }, [ledgerParty, state.ledgerEntries]);

  return (
    <div className="space-y-6">
      {/* Receivables / Payables Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Buyer Receivables (Due from Buyers)</div>
          <div className="font-display font-bold text-2xl text-teal-700 tabular-nums mt-1">
            {formatCurrency(kpis.totalReceivables, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Supplier Payables (Resin &amp; Packing Due)</div>
          <div className="font-display font-bold text-2xl text-rose-700 tabular-nums mt-1">
            {formatCurrency(kpis.totalPayables, sym)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-slate-500">Net Factory Receivable Position</div>
          <div className="font-display font-bold text-2xl text-[#16324f] tabular-nums mt-1">
            {formatCurrency(kpis.totalReceivables - kpis.totalPayables, sym)}
          </div>
        </div>
      </div>

      {/* Filter + Add Bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All Contacts' },
              { id: 'customer', label: 'Buyers / Distributors' },
              { id: 'supplier', label: 'Polymer & Material Suppliers' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium shadow-xs transition-colors cursor-pointer"
        >
          <UserPlus className="w-4 h-4 text-teal-300" />
          Add Supplier / Buyer
        </button>
      </div>

      {/* Parties Ledger Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 text-xs text-slate-500 bg-slate-50/60">
                <th className="text-left font-medium px-6 py-3">Company / Party</th>
                <th className="text-left font-medium px-4 py-3">Role</th>
                <th className="text-left font-medium px-4 py-3">Contact</th>
                <th className="text-right font-medium px-4 py-3">Balance Due</th>
                <th className="text-right font-medium px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60">
              {partiesWithBalances.map((party) => (
                <tr key={party.id} className="hover:bg-white/70 transition-colors">
                  <td className="px-6 py-3.5">
                    <div className="font-medium text-slate-900">{party.name}</div>
                    <div className="text-xs text-slate-500">{party.address || 'No address'}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`text-xs font-medium ${
                        party.type === 'customer' ? 'text-teal-700' : 'text-[#16324f]'
                      }`}
                    >
                      {party.type === 'customer' ? 'Buyer (Receivable)' : 'Supplier (Payable)'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    <div>{party.phone || '—'}</div>
                    <div className="text-slate-400">{party.email}</div>
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-mono-num font-semibold ${
                      party.balance <= 0
                        ? 'text-slate-600'
                        : party.type === 'customer'
                          ? 'text-teal-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {formatCurrency(party.balance, sym)}
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenPayment(party)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#16324f] hover:bg-[#0f243a] text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        {party.type === 'customer' ? 'Receive' : 'Pay'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLedgerParty(party)}
                        aria-label={`View ledger for ${party.name}`}
                        className="p-2 rounded-lg text-slate-500 hover:text-[#16324f] hover:bg-slate-100 transition-colors"
                      >
                        <BookText className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteParty(party.id)}
                        aria-label={`Delete ${party.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Party Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAddOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />
          <form
            onSubmit={handleAddParty}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-party-title"
            className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 id="add-party-title" className="font-display font-bold text-base text-slate-900">
                Add Supplier or Buyer
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {partyError && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs">
                {partyError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'customer', label: 'Buyer / Distributor' },
                  { id: 'supplier', label: 'Material Supplier' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setNewParty((p) => ({ ...p, type: t.id }))}
                  className={`py-2 rounded-xl border text-xs font-medium ${
                    newParty.type === t.id
                      ? 'border-[#16324f] bg-slate-100 text-[#16324f]'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="party-name" className="block text-xs font-medium text-slate-700 mb-1">
                Company / Contact Name *
              </label>
              <input
                id="party-name"
                type="text"
                value={newParty.name}
                onChange={(e) => setNewParty((p) => ({ ...p, name: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="party-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone
                </label>
                <input
                  id="party-phone"
                  type="text"
                  value={newParty.phone}
                  onChange={(e) => setNewParty((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label htmlFor="party-opening" className="block text-xs font-medium text-slate-700 mb-1">
                  Opening Balance ({sym.trim()})
                </label>
                <input
                  id="party-opening"
                  type="number"
                  min="0"
                  step="0.01"
                  value={newParty.openingBalance}
                  onChange={(e) => setNewParty((p) => ({ ...p, openingBalance: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label htmlFor="party-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                id="party-email"
                type="email"
                value={newParty.email}
                onChange={(e) => setNewParty((p) => ({ ...p, email: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="party-address" className="block text-xs font-medium text-slate-700 mb-1">
                Industrial City / Address
              </label>
              <input
                id="party-address"
                type="text"
                value={newParty.address}
                onChange={(e) => setNewParty((p) => ({ ...p, address: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16324f] hover:bg-[#0f243a] text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                Save Contact
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentParty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setPaymentParty(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />
          <form
            onSubmit={handleSubmitPayment}
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-payment-title"
            className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 id="record-payment-title" className="font-display font-bold text-base text-slate-900">
                  {paymentParty.type === 'customer' ? 'Receive Buyer Payment' : 'Record Supplier Payment'}
                </h3>
                <p className="text-xs text-slate-500">{paymentParty.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentParty(null)}
                aria-label="Close payment modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {payError && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs">{payError}</div>
            )}

            <div>
              <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700 mb-1">
                Amount ({sym.trim()})
              </label>
              <input
                id="pay-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm font-mono-num"
              />
            </div>

            <div>
              <label htmlFor="pay-ref" className="block text-xs font-medium text-slate-700 mb-1">
                Transfer / Voucher #
              </label>
              <input
                id="pay-ref"
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="pay-note" className="block text-xs font-medium text-slate-700 mb-1">
                Note
              </label>
              <input
                id="pay-note"
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentParty(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Party Ledger Statement Modal */}
      {ledgerParty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setLedgerParty(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ledger-statement-title"
            className="relative z-10 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 id="ledger-statement-title" className="font-display font-bold text-base text-slate-900">
                  Ledger Statement — {ledgerParty.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Opening Balance: {formatCurrency(ledgerParty.openingBalance, sym)} · Current Due:{' '}
                  <strong className="font-mono-num text-slate-900">
                    {formatCurrency(calculatePartyBalance(ledgerParty, state.ledgerEntries), sym)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLedgerParty(null)}
                aria-label="Close ledger modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedPartyEntries.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No transactions recorded yet for this contact.
              </p>
            ) : (
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="text-left py-2 font-medium">Date</th>
                    <th className="text-left py-2 font-medium">Type</th>
                    <th className="text-left py-2 font-medium">Reference / Note</th>
                    <th className="text-right py-2 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedPartyEntries.map((entry) => {
                    const isCreditReduction =
                      entry.entryType === 'payment_received' || entry.entryType === 'payment_made';
                    return (
                      <tr key={entry.id}>
                        <td className="py-2.5 font-mono-num text-slate-500">
                          {new Date(entry.timestamp).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="py-2.5 capitalize text-slate-700">
                          {entry.entryType.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 text-slate-600">
                          <span className="font-medium text-slate-800">{entry.reference}</span>
                          {entry.note && ` — ${entry.note}`}
                        </td>
                        <td
                          className={`py-2.5 text-right font-mono-num font-semibold ${
                            isCreditReduction ? 'text-teal-700' : 'text-slate-900'
                          }`}
                        >
                          {isCreditReduction ? '-' : '+'}
                          {formatCurrency(entry.amount, sym)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
