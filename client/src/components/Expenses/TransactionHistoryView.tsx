import React, { useState, useMemo } from 'react';
import { Expense, ExpenseCategory, PaymentMethod, formatINR, formatDateIndian } from '@expense-tracker/shared';
import {
  Search,
  Filter,
  FileSpreadsheet,
  FileText,
  Download,
  Trash2,
  Calendar,
  CreditCard,
  Tag,
  ArrowUpDown,
  Pencil
} from 'lucide-react';
import { exportToCSV, exportToExcel, exportToPDF } from '../../services/exportService';

interface Props {
  expenses: Expense[];
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  onDelete: (id: number) => Promise<void>;
  onEdit?: (expense: Expense) => void;
  onRefresh: () => void;
}

export const TransactionHistoryView: React.FC<Props> = ({
  expenses,
  categories,
  paymentMethods,
  onDelete,
  onEdit,
  onRefresh
}) => {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Filtered and sorted expenses
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter(e => {
        if (!e.isActive) return false;
        if (selectedCat !== 'all' && e.categoryId !== parseInt(selectedCat, 10)) return false;
        if (selectedPaymentMethod !== 'all' && e.paymentMethodId !== parseInt(selectedPaymentMethod, 10)) return false;
        if (startDate && e.expenseDate < startDate) return false;
        if (endDate && e.expenseDate > endDate) return false;
        if (search) {
          const s = search.toLowerCase();
          const descMatch = (e.description || '').toLowerCase().includes(s);
          const catMatch = (e.categoryName || '').toLowerCase().includes(s);
          if (!descMatch && !catMatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date') {
          return sortOrder === 'desc'
            ? b.expenseDate.localeCompare(a.expenseDate)
            : a.expenseDate.localeCompare(b.expenseDate);
        } else {
          return sortOrder === 'desc' ? b.amount - a.amount : a.amount - b.amount;
        }
      });
  }, [expenses, selectedCat, selectedPaymentMethod, startDate, endDate, search, sortBy, sortOrder]);

  const totalFilteredAmount = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
  }, [filteredExpenses]);

  return (
    <div className="glass-card p-3 p-xl-4 mb-4">
      {/* Header & Export Bar */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h5 className="text-white fw-bold mb-0">Expense Ledger & Transaction History</h5>
          <span className="text-dim fs-8">
            Showing {filteredExpenses.length} entries — Total: {formatINR(totalFilteredAmount)}
          </span>
        </div>

        {/* Export Buttons */}
        <div className="d-flex align-items-center gap-2">
          <button
            className="btn btn-sm btn-outline-light d-flex align-items-center gap-1"
            onClick={() => exportToCSV(filteredExpenses)}
            title="Download CSV"
          >
            <Download size={14} /> CSV
          </button>
          <button
            className="btn btn-sm btn-outline-success d-flex align-items-center gap-1"
            onClick={() => exportToExcel(filteredExpenses)}
            title="Download Excel"
          >
            <FileSpreadsheet size={14} /> Excel
          </button>
          <button
            className="btn btn-sm btn-outline-danger d-flex align-items-center gap-1"
            onClick={() => exportToPDF(filteredExpenses)}
            title="Download PDF"
          >
            <FileText size={14} /> PDF
          </button>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="row g-2 mb-3">
        {/* Search */}
        <div className="col-12 col-md-4">
          <div className="position-relative">
            <Search size={16} className="position-absolute text-dim" style={{ left: '12px', top: '12px' }} />
            <input
              type="text"
              className="form-control form-control-sm form-control-custom ps-5"
              placeholder="Search description or category..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Category Filter */}
        <div className="col-6 col-md-2">
          <select
            className="form-select form-select-sm form-control-custom"
            value={selectedCat}
            onChange={e => setSelectedCat(e.target.value)}
          >
            <option value="all">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Payment Method Filter */}
        <div className="col-6 col-md-2">
          <select
            className="form-select form-select-sm form-control-custom"
            value={selectedPaymentMethod}
            onChange={e => setSelectedPaymentMethod(e.target.value)}
          >
            <option value="all">All Payment Modes</option>
            {paymentMethods.map(p => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Date Range Start */}
        <div className="col-6 col-md-2">
          <input
            type="date"
            className="form-control form-control-sm form-control-custom"
            style={{ colorScheme: 'dark' }}
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            placeholder="From Date"
          />
        </div>

        {/* Date Range End */}
        <div className="col-6 col-md-2">
          <input
            type="date"
            className="form-control form-control-sm form-control-custom"
            style={{ colorScheme: 'dark' }}
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            placeholder="To Date"
          />
        </div>
      </div>

      {/* Mobile Card View (d-md-none) */}
      <div className="d-md-none d-flex flex-column gap-2 mb-3">
        {filteredExpenses.length > 0 ? (
          filteredExpenses.map(exp => (
            <div
              key={exp.id}
              className="p-3 rounded-3"
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)'
              }}
            >
              <div className="d-flex align-items-center justify-content-between mb-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="badge-soft badge-soft-info fs-8">
                    {exp.categoryIcon || '📦'} {exp.categoryName || 'Other'}
                  </span>
                  <span className="badge-soft badge-soft-light text-dim fs-9">
                    {exp.paymentMethodName || 'UPI'}
                  </span>
                </div>
                <div className="mono-font fw-bold fs-7 text-white">
                  {formatINR(exp.amount)}
                </div>
              </div>

              {exp.description && (
                <div className="text-light fs-8 mb-2" style={{ wordBreak: 'break-word' }}>
                  {exp.description}
                </div>
              )}

              <div className="d-flex align-items-center justify-content-between pt-2 border-top border-secondary border-opacity-10">
                <span className="mono-font fs-9 text-dim">
                  {formatDateIndian(exp.expenseDate)}
                </span>
                <div className="d-flex align-items-center gap-2">
                  {onEdit && (
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-info p-1"
                      onClick={() => onEdit(exp)}
                      title="Edit expense"
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-dim text-hover-danger p-1"
                    onClick={() => onDelete(exp.id)}
                    title="Delete expense"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-5 text-dim">
            No expense records found matching filter criteria.
          </div>
        )}
      </div>

      {/* Desktop Ledger Table (d-none d-md-block) */}
      <div className="table-responsive d-none d-md-block">
        <table className="table table-dark table-hover align-middle mb-0" style={{ background: 'transparent' }}>
          <thead>
            <tr className="text-dim fs-8 text-uppercase" style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <th
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  if (sortBy === 'date') setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                  else setSortBy('date');
                }}
              >
                <div className="d-flex align-items-center gap-1">
                  Date <ArrowUpDown size={12} />
                </div>
              </th>
              <th>Category</th>
              <th>Payment Mode</th>
              <th>Description</th>
              <th
                className="text-end"
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  if (sortBy === 'amount') setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                  else setSortBy('amount');
                }}
              >
                <div className="d-flex align-items-center justify-content-end gap-1">
                  Amount <ArrowUpDown size={12} />
                </div>
              </th>
              <th className="text-center" style={{ width: '80px' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredExpenses.length > 0 ? (
              filteredExpenses.map(exp => (
                <tr key={exp.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td className="mono-font fs-8 text-light">{formatDateIndian(exp.expenseDate)}</td>
                  <td>
                    <span className="badge-soft badge-soft-info">
                      {exp.categoryIcon || '📦'} {exp.categoryName || 'Other'}
                    </span>
                  </td>
                  <td>
                    <span className="badge-soft badge-soft-light text-dim fs-8">
                      {exp.paymentMethodName || 'UPI'}
                    </span>
                  </td>
                  <td className="text-light fs-8">{exp.description || '—'}</td>
                  <td className="text-end mono-font fw-bold fs-7 text-white">
                    {formatINR(exp.amount)}
                  </td>
                  <td className="text-center">
                    <div className="d-flex align-items-center justify-content-center gap-1">
                      {onEdit && (
                        <button
                          type="button"
                          className="btn btn-sm btn-link text-dim text-hover-info p-1"
                          onClick={() => onEdit(exp)}
                          title="Edit expense"
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-dim text-hover-danger p-1"
                        onClick={() => onDelete(exp.id)}
                        title="Delete expense"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="text-center py-5 text-dim">
                  No expense records found matching filter criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
