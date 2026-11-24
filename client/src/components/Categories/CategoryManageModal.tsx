import React, { useState } from 'react';
import { ExpenseCategory, LoanCategory } from '@expense-tracker/shared';
import { api } from '../../services/api';
import { X, Plus, Edit2, Trash2, Check, Sparkles, Tag, Landmark, Layers } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  loanCategories?: LoanCategory[];
  initialTab?: 'expense' | 'loan';
  onRefresh: () => void;
}

export const CategoryManageModal: React.FC<Props> = ({
  isOpen,
  onClose,
  categories,
  loanCategories = [],
  initialTab = 'expense',
  onRefresh
}) => {
  const [activeTab, setActiveTab] = useState<'expense' | 'loan'>(initialTab);

  // Expense Category Edit State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('📦');
  const [editType, setEditType] = useState('Expense');

  // Expense Category Add State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🛍️');
  const [newType, setNewType] = useState('Expense');

  // Loan Category Edit State
  const [editingLoanCatId, setEditingLoanCatId] = useState<number | null>(null);
  const [editLoanCatName, setEditLoanCatName] = useState('');
  const [editLoanCatIcon, setEditLoanCatIcon] = useState('🏦');
  const [editLoanCatDirection, setEditLoanCatDirection] = useState<'BORROWED' | 'LENT' | 'BOTH'>('BORROWED');

  // Loan Category Add State
  const [showAddLoanCatForm, setShowAddLoanCatForm] = useState(false);
  const [newLoanCatName, setNewLoanCatName] = useState('');
  const [newLoanCatIcon, setNewLoanCatIcon] = useState('🏦');
  const [newLoanCatDirection, setNewLoanCatDirection] = useState<'BORROWED' | 'LENT' | 'BOTH'>('BORROWED');

  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const popularEmojis = ['🍔', '☕', '⛽', '🚗', '🏠', '🛍️', '🏥', '📱', '🎬', '👤', '💳', '💰', '🤝', '✈️', '🎮', '🏋️', '📚', '📦'];
  const loanEmojis = ['🏦', '💳', '💰', '🤝', '💼', '🚗', '🏠', '🎓', '💸', '🪙', '📈', '🏢', '🏷️'];

  // Expense Handlers
  const startEdit = (cat: ExpenseCategory) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditIcon(cat.icon || '📦');
    setEditType(cat.type || 'Expense');
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editName.trim()) return;
    setIsSubmitting(true);
    try {
      await api.updateCategory(editingId, {
        name: editName.trim(),
        icon: editIcon,
        type: editType
      });
      setEditingId(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to update category');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete or deactivate this expense category?')) return;
    try {
      await api.deleteCategory(id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to delete category');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setIsSubmitting(true);
    try {
      await api.createCategory({
        name: newName.trim(),
        icon: newIcon,
        type: newType
      });
      setNewName('');
      setShowAddForm(false);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to create category');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Loan Category Handlers
  const startLoanCatEdit = (lc: LoanCategory) => {
    setEditingLoanCatId(lc.id);
    setEditLoanCatName(lc.name);
    setEditLoanCatIcon(lc.icon || '🏦');
    setEditLoanCatDirection(lc.direction || 'BORROWED');
  };

  const handleSaveLoanCatEdit = async () => {
    if (!editingLoanCatId || !editLoanCatName.trim()) return;
    setIsSubmitting(true);
    try {
      await api.updateLoanCategory(editingLoanCatId, {
        name: editLoanCatName.trim(),
        icon: editLoanCatIcon,
        direction: editLoanCatDirection
      });
      setEditingLoanCatId(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to update loan category');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteLoanCat = async (id: number) => {
    if (!window.confirm('Delete or deactivate this loan category?')) return;
    try {
      await api.deleteLoanCategory(id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to delete loan category');
    }
  };

  const handleCreateLoanCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLoanCatName.trim()) return;
    setIsSubmitting(true);
    try {
      await api.createLoanCategory({
        name: newLoanCatName.trim(),
        icon: newLoanCatIcon,
        direction: newLoanCatDirection
      });
      setNewLoanCatName('');
      setShowAddLoanCatForm(false);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to create loan category');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{ maxWidth: '540px', maxHeight: 'min(90vh, 740px)', height: 'auto', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header (44px min touch target compliant) */}
        <div className="d-flex justify-content-between align-items-center mb-3 flex-shrink-0">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)'
              }}
            >
              {activeTab === 'expense' ? <Tag size={20} /> : <Landmark size={20} />}
            </div>
            <div>
              <h5 className="fw-bold mb-0" style={{ fontSize: '18px', lineHeight: '24px', color: 'var(--ios-text-primary, #F8FAFC)' }}>
                Manage Categories
              </h5>
              <span className="text-dim" style={{ fontSize: '14px', lineHeight: '20px' }}>
                Customize expense and loan/debt classifications
              </span>
            </div>
          </div>
          <button
            type="button"
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer text-dim"
            style={{ width: '44px', height: '44px', backgroundColor: 'var(--ios-surface-subtle, #1E293B)' }}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs: Expense Categories vs Loan Categories */}
        <div className="ios-segmented-control mb-3 flex-shrink-0">
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'expense' ? 'active' : ''}`}
            onClick={() => setActiveTab('expense')}
          >
            <Tag size={14} />
            <span>Expense Categories ({categories.length})</span>
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'loan' ? 'active' : ''}`}
            onClick={() => setActiveTab('loan')}
          >
            <Landmark size={14} />
            <span>Loan Categories ({loanCategories.length})</span>
          </button>
        </div>

        {/* Scrollable Tab Body */}
        <div className="overflow-y-auto pe-1 flex-grow-1" style={{ paddingBottom: '16px', minHeight: 0 }}>
        {/* ================= TAB 1: EXPENSE CATEGORIES ================= */}
        {activeTab === 'expense' && (
          <>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className="text-dim fs-8">Available Daily Expense Categories</span>
              {!showAddForm && (
                <button
                  className="btn btn-sm btn-outline-success d-flex align-items-center gap-1 rounded-3 py-1 px-2.5 fs-8"
                  onClick={() => setShowAddForm(true)}
                >
                  <Plus size={14} /> Add Category
                </button>
              )}
            </div>

            {/* Add New Expense Category Form (Rule 4: Standard 50px input height, 16px font size) */}
            {showAddForm && (
              <form onSubmit={handleCreate} className="glass-card p-3 mb-3 border-emerald">
                <h6 className="fw-bold mb-3" style={{ fontSize: '16px', color: 'var(--ios-text-primary, #F8FAFC)' }}>Create New Expense Category</h6>
                <div className="d-flex gap-2 mb-3">
                  <input
                    type="text"
                    className="ios-input flex-grow-1"
                    style={{ height: '50px', borderRadius: '12px', fontSize: '16px', padding: '0 16px' }}
                    placeholder="e.g. Electricity Bill, Gym, Books"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    required
                  />
                  <select
                    className="ios-date-picker"
                    style={{ width: '130px', height: '50px', borderRadius: '12px', fontSize: '16px', padding: '0 12px' }}
                    value={newType}
                    onChange={e => setNewType(e.target.value)}
                  >
                    <option value="Expense">Expense</option>
                    <option value="Debt">Debt</option>
                    <option value="Transfer">Transfer</option>
                  </select>
                </div>

                <div className="mb-3">
                  <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-2">Pick an Icon:</label>
                  <div className="d-flex flex-wrap gap-1.5">
                    {popularEmojis.map(emoji => (
                      <button
                        key={emoji}
                        type="button"
                        className={`btn p-0 d-flex align-items-center justify-content-center cursor-pointer transition active:scale-90 ${newIcon === emoji ? 'btn-success' : 'btn-outline-secondary'}`}
                        style={{ width: '40px', height: '40px', borderRadius: '10px', fontSize: '20px' }}
                        onClick={() => setNewIcon(emoji)}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-success fw-bold px-4 cursor-pointer transition active:scale-95" style={{ height: '50px', borderRadius: '12px', fontSize: '16px' }} disabled={isSubmitting}>
                    <Check size={18} className="me-1" /> Create Category
                  </button>
                  <button type="button" className="btn btn-outline-secondary px-3 cursor-pointer transition active:scale-95" style={{ height: '50px', borderRadius: '12px', fontSize: '14px' }} onClick={() => setShowAddForm(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* List of Expense Categories */}
            <div className="d-flex flex-column gap-2" style={{ maxHeight: '380px', overflowY: 'auto' }}>
              {categories.map(cat => {
                const isEditing = editingId === cat.id;
                return (
                  <div key={cat.id} className="p-3 rounded-3 d-flex align-items-center justify-content-between border border-white border-opacity-10" style={{ background: 'rgba(255, 255, 255, 0.03)' }}>
                    {isEditing ? (
                      <div className="w-100">
                        <div className="d-flex gap-2 mb-2">
                          <input
                            type="text"
                            className="ios-input flex-grow-1 fs-7"
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            placeholder="Category name"
                          />
                          <select
                            className="ios-date-picker py-1 fs-8"
                            style={{ width: '110px' }}
                            value={editType}
                            onChange={e => setEditType(e.target.value)}
                          >
                            <option value="Expense">Expense</option>
                            <option value="Debt">Debt</option>
                            <option value="Transfer">Transfer</option>
                          </select>
                        </div>

                        <div className="d-flex flex-wrap gap-1 mb-2">
                          {popularEmojis.map(emoji => (
                            <button
                              key={emoji}
                              type="button"
                              className={`btn btn-sm p-0 px-1 fs-6 ${editIcon === emoji ? 'bg-primary rounded' : ''}`}
                              onClick={() => setEditIcon(emoji)}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>

                        <div className="d-flex gap-2">
                          <button className="btn btn-sm btn-success py-1 px-3 fw-bold rounded-3" onClick={handleSaveEdit} disabled={isSubmitting}>
                            <Check size={14} className="me-1" /> Save
                          </button>
                          <button className="btn btn-sm btn-outline-secondary py-1 px-3 rounded-3" onClick={() => setEditingId(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="d-flex align-items-center gap-3">
                          <span className="fs-3">{cat.icon}</span>
                          <div>
                            <div className="fw-bold text-white fs-6 mb-0">{cat.name}</div>
                            <span className="badge-soft badge-soft-info py-0 px-2" style={{ fontSize: '10px' }}>
                              {cat.type}
                            </span>
                          </div>
                        </div>

                        <div className="d-flex align-items-center gap-1">
                          <button className="btn btn-sm btn-link text-dim text-hover-white p-1" onClick={() => startEdit(cat)} title="Edit category">
                            <Edit2 size={16} />
                          </button>
                          <button className="btn btn-sm btn-link text-dim text-hover-danger p-1" onClick={() => handleDelete(cat.id)} title="Delete category">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ================= TAB 2: LOAN & DEBT CATEGORIES ================= */}
        {activeTab === 'loan' && (
          <>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <span className="text-dim fs-8">Loan & Debt Facility Types</span>
              </div>
              {!showAddLoanCatForm && (
                <button
                  className="btn btn-sm btn-outline-success d-flex align-items-center gap-1 rounded-3 py-1 px-2.5 fs-8"
                  onClick={() => setShowAddLoanCatForm(true)}
                >
                  <Plus size={14} /> Add Loan Type
                </button>
              )}
            </div>

            {/* Add New Loan Category Form */}
            {showAddLoanCatForm && (
              <form onSubmit={handleCreateLoanCat} className="glass-card p-3 mb-3 border-emerald">
                <h6 className="fw-bold text-white mb-2 fs-7">Create New Loan Category</h6>
                <div className="d-flex gap-2 mb-2">
                  <input
                    type="text"
                    className="ios-input flex-grow-1 fs-7"
                    placeholder="e.g. Business Loan, Chit Fund, Hand Loan"
                    value={newLoanCatName}
                    onChange={e => setNewLoanCatName(e.target.value)}
                    required
                  />
                  <select
                    className="ios-date-picker fs-8 py-1"
                    style={{ width: '130px' }}
                    value={newLoanCatDirection}
                    onChange={e => setNewLoanCatDirection(e.target.value as any)}
                  >
                    <option value="BORROWED">Debt (I Owe)</option>
                    <option value="LENT">Lent (I Gave)</option>
                    <option value="BOTH">Both</option>
                  </select>
                </div>

                <div className="mb-2">
                  <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-1">Pick an Icon:</label>
                  <div className="d-flex flex-wrap gap-1">
                    {loanEmojis.map(emoji => (
                      <button
                        key={emoji}
                        type="button"
                        className={`btn btn-sm p-0 px-1.5 fs-5 rounded-2 ${newLoanCatIcon === emoji ? 'btn-success' : 'btn-outline-secondary'}`}
                        onClick={() => setNewLoanCatIcon(emoji)}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-sm btn-success py-1.5 px-3 fw-bold rounded-3" disabled={isSubmitting}>
                    <Check size={14} className="me-1" /> Save Category
                  </button>
                  <button type="button" className="btn btn-sm btn-outline-secondary py-1.5 px-3 rounded-3" onClick={() => setShowAddLoanCatForm(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* List of Loan Categories */}
            <div className="d-flex flex-column gap-2" style={{ maxHeight: '380px', overflowY: 'auto' }}>
              {(loanCategories && loanCategories.length > 0 ? loanCategories : []).map(lc => {
                const isEditing = editingLoanCatId === lc.id;
                return (
                  <div key={lc.id} className="p-3 rounded-3 d-flex align-items-center justify-content-between border border-white border-opacity-10" style={{ background: 'rgba(255, 255, 255, 0.03)' }}>
                    {isEditing ? (
                      <div className="w-100">
                        <div className="d-flex gap-2 mb-2">
                          <input
                            type="text"
                            className="ios-input flex-grow-1 fs-7"
                            value={editLoanCatName}
                            onChange={e => setEditLoanCatName(e.target.value)}
                            placeholder="Loan category name"
                          />
                          <select
                            className="ios-date-picker py-1 fs-8"
                            style={{ width: '130px' }}
                            value={editLoanCatDirection}
                            onChange={e => setEditLoanCatDirection(e.target.value as any)}
                          >
                            <option value="BORROWED">Debt (I Owe)</option>
                            <option value="LENT">Lent (I Gave)</option>
                            <option value="BOTH">Both</option>
                          </select>
                        </div>

                        <div className="d-flex flex-wrap gap-1 mb-2">
                          {loanEmojis.map(emoji => (
                            <button
                              key={emoji}
                              type="button"
                              className={`btn btn-sm p-0 px-1 fs-6 ${editLoanCatIcon === emoji ? 'bg-primary rounded' : ''}`}
                              onClick={() => setEditLoanCatIcon(emoji)}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>

                        <div className="d-flex gap-2">
                          <button className="btn btn-sm btn-success py-1 px-3 fw-bold rounded-3" onClick={handleSaveLoanCatEdit} disabled={isSubmitting}>
                            <Check size={14} className="me-1" /> Save
                          </button>
                          <button className="btn btn-sm btn-outline-secondary py-1 px-3 rounded-3" onClick={() => setEditingLoanCatId(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="d-flex align-items-center gap-3">
                          <span className="fs-3">{lc.icon || '🏦'}</span>
                          <div>
                            <div className="fw-bold text-white fs-6 mb-0">{lc.name}</div>
                            <span
                              className={`badge-soft py-0 px-2 ${
                                lc.direction === 'LENT'
                                  ? 'badge-soft-success'
                                  : lc.direction === 'BOTH'
                                  ? 'badge-soft-info'
                                  : 'badge-soft-danger'
                              }`}
                              style={{ fontSize: '10px' }}
                            >
                              {lc.direction === 'LENT' ? 'Lent (Asset)' : lc.direction === 'BOTH' ? 'Mutual' : 'Borrowing (Debt)'}
                            </span>
                          </div>
                        </div>

                        <div className="d-flex align-items-center gap-1">
                          <button className="btn btn-sm btn-link text-dim text-hover-white p-1" onClick={() => startLoanCatEdit(lc)} title="Edit category">
                            <Edit2 size={16} />
                          </button>
                          <button className="btn btn-sm btn-link text-dim text-hover-danger p-1" onClick={() => handleDeleteLoanCat(lc.id)} title="Delete category">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
};
