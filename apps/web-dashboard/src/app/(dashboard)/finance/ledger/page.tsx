'use client';
/**
 * D-010 — Vendor / Customer Ledger
 *
 * Financial ledger tracking balances, credit accounts, and transaction
 * history for suppliers (vendors) and B2B customers.
 */
import React, { useState, useEffect } from 'react';

interface LedgerEntry {
  id: string;
  date: string;
  type: 'invoice' | 'payment' | 'adjustment';
  reference: string;
  debit: number;
  credit: number;
  balance: number;
  notes: string;
}

interface Account {
  id: string;
  name: string;
  type: 'vendor' | 'customer';
  contact: string;
  current_balance: number; // positive = we owe them, negative = they owe us
}

export default function LedgerPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);

  useEffect(() => {
    // Mock Data Fetch
    setAccounts([
      { id: 'v1', name: 'Metro Cash & Carry', type: 'vendor', contact: '0300-1111111', current_balance: 45000 },
      { id: 'v2', name: 'Fauji Fresh n Freeze', type: 'vendor', contact: '0321-2222222', current_balance: 12500 },
      { id: 'c1', name: 'Corporate Event Co.', type: 'customer', contact: 'corp@example.com', current_balance: -80000 },
    ]);
  }, []);

  useEffect(() => {
    if (selectedAccount) {
      // Mock Entries based on selection
      let bal = 0;
      const mockEntries: LedgerEntry[] = [
        { id: '1', date: '2026-05-01', type: 'invoice', reference: 'INV-1001', debit: 0, credit: 50000, balance: 50000, notes: 'Monthly Supplies' },
        { id: '2', date: '2026-05-05', type: 'payment', reference: 'CHQ-889', debit: 20000, credit: 0, balance: 30000, notes: 'Partial Payment' },
        { id: '3', date: '2026-05-10', type: 'invoice', reference: 'INV-1045', debit: 0, credit: 15000, balance: 45000, notes: 'Weekly Fresh' },
      ];
      setEntries(selectedAccount.type === 'vendor' ? mockEntries : []);
    } else {
      setEntries([]);
    }
  }, [selectedAccount]);

  return (
    <div style={{ padding: '24px', display: 'flex', gap: '24px', height: 'calc(100vh - 100px)' }}>
      {/* Sidebar: Accounts List */}
      <div style={{ width: '300px', display: 'flex', flexDirection: 'column', gap: '16px', borderRight: '1px solid #333', paddingRight: '24px' }}>
        <h2 style={{ color: '#fff', fontSize: '20px', margin: 0 }}>Ledger Accounts</h2>
        
        <div style={{ display: 'flex', gap: '8px' }}>
          <button style={{ flex: 1, padding: '8px', background: '#222', color: '#fff', border: 'none', borderRadius: '4px' }}>Vendors</button>
          <button style={{ flex: 1, padding: '8px', background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: '4px' }}>Customers</button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {accounts.map(acc => (
            <div 
              key={acc.id} 
              onClick={() => setSelectedAccount(acc)}
              style={{
                padding: '12px', borderRadius: '8px', cursor: 'pointer',
                backgroundColor: selectedAccount?.id === acc.id ? '#1a1a2e' : 'transparent',
                border: `1px solid ${selectedAccount?.id === acc.id ? '#3b82f6' : '#222'}`
              }}
            >
              <h4 style={{ margin: '0 0 4px', color: '#fff', fontSize: '14px' }}>{acc.name}</h4>
              <p style={{ margin: 0, fontSize: '12px', color: acc.current_balance > 0 ? '#ef4444' : '#22c55e' }}>
                Bal: Rs {Math.abs(acc.current_balance).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content: Ledger Entries */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {selectedAccount ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h1 style={{ color: '#fff', fontSize: '24px', margin: '0 0 4px' }}>{selectedAccount.name}</h1>
                <p style={{ color: '#888', margin: 0, fontSize: '13px' }}>{selectedAccount.contact} • {selectedAccount.type.toUpperCase()}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ color: '#888', margin: '0 0 4px', fontSize: '12px', textTransform: 'uppercase' }}>Current Balance</p>
                <p style={{ color: selectedAccount.current_balance > 0 ? '#ef4444' : '#22c55e', margin: 0, fontSize: '28px', fontWeight: 'bold' }}>
                  Rs {Math.abs(selectedAccount.current_balance).toLocaleString()}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
              <button style={actionBtnStyle}>+ Add Invoice</button>
              <button style={actionBtnStyle}>+ Add Payment</button>
              <button style={actionBtnStyle}>Export Statement</button>
            </div>

            <div style={{ flex: 1, backgroundColor: '#1a1a2e', borderRadius: '12px', border: '1px solid #2a2a4a', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead style={{ backgroundColor: '#0f0f23' }}>
                  <tr>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Reference</th>
                    <th style={thStyle}>Type</th>
                    <th style={{...thStyle, textAlign: 'right'}}>Debit (Rs)</th>
                    <th style={{...thStyle, textAlign: 'right'}}>Credit (Rs)</th>
                    <th style={{...thStyle, textAlign: 'right'}}>Balance (Rs)</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.length === 0 ? (
                    <tr><td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#888' }}>No entries found</td></tr>
                  ) : (
                    entries.map(entry => (
                      <tr key={entry.id} style={{ borderBottom: '1px solid #2a2a4a' }}>
                        <td style={tdStyle}>{entry.date}</td>
                        <td style={tdStyle}>
                          {entry.reference}
                          <div style={{ fontSize: '11px', color: '#666', marginTop: '2px' }}>{entry.notes}</div>
                        </td>
                        <td style={tdStyle}>{entry.type}</td>
                        <td style={{...tdStyle, textAlign: 'right', color: entry.debit > 0 ? '#22c55e' : '#ccc'}}>{entry.debit > 0 ? entry.debit.toLocaleString() : '-'}</td>
                        <td style={{...tdStyle, textAlign: 'right', color: entry.credit > 0 ? '#ef4444' : '#ccc'}}>{entry.credit > 0 ? entry.credit.toLocaleString() : '-'}</td>
                        <td style={{...tdStyle, textAlign: 'right', fontWeight: 'bold'}}>{entry.balance.toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#555' }}>
            Select an account to view ledger
          </div>
        )}
      </div>
    </div>
  );
}

const thStyle: React.CSSProperties = { padding: '12px 16px', color: '#888', fontSize: '12px', textTransform: 'uppercase', borderBottom: '1px solid #333' };
const tdStyle: React.CSSProperties = { padding: '16px', color: '#fff', fontSize: '14px' };
const actionBtnStyle: React.CSSProperties = { padding: '8px 16px', backgroundColor: '#222', border: '1px solid #444', color: '#fff', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' };
