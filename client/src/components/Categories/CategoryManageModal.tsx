import React, { useState, useEffect } from 'react';
import { ExpenseCategory, LoanCategory, isDebtRepaymentExpense } from '@expense-tracker/shared';
import { api } from '../../services/api';
import { X, Plus, Edit2, Trash2, Check, Sparkles, Tag, Landmark, AlertCircle, CheckCircle2 } from 'lucide-react';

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
  categories: propCategories = [],
  loanCategories: propLoanCategories = [],
  initialTab = 'expense',
  onRefresh
}) => {
  const [activeTab, setActiveTab] = useState<'expense' | 'loan'>(initialTab);

  // Local synced category lists for instant optimistic updates
  const [localCategories, setLocalCategories] = useState<ExpenseCategory[]>(propCategories);
  const [localLoanCategories, setLocalLoanCategories] = useState<LoanCategory[]>(propLoanCategories);

  // Status & Feedback Toast
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // Sync with props whenever parent updates
  useEffect(() => {
    if (propCategories && propCategories.length > 0) {
      setLocalCategories(propCategories);
    }
  }, [propCategories]);

  useEffect(() => {
    if (propLoanCategories && propLoanCategories.length > 0) {
      setLocalLoanCategories(propLoanCategories);
    }
  }, [propLoanCategories]);

  // Fetch fresh data directly from server on open to bypass any parent dashboard caches
  useEffect(() => {
    if (isOpen) {
      api.getCategories()
        .then(cats => {
          if (Array.isArray(cats) && cats.length > 0) {
            setLocalCategories(cats);
          }
        })
        .catch(err => console.warn('Failed to load fresh categories:', err));

      api.getLoanCategories()
        .then(lcs => {
          if (Array.isArray(lcs) && lcs.length > 0) {
            setLocalLoanCategories(lcs);
          }
        })
        .catch(err => console.warn('Failed to load fresh loan categories:', err));
    }
  }, [isOpen]);

  // Expense Category Edit State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('📦');
  const [editType, setEditType] = useState('Expense');
  const [editIsDebtRepayment, setEditIsDebtRepayment] = useState(false);

  // Expense Category Add State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🛍️');
  const [newType, setNewType] = useState('Expense');
  const [newIsDebtRepayment, setNewIsDebtRepayment] = useState(false);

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

  // Expense Category Handlers
  const startEdit = (cat: ExpenseCategory) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditIcon(cat.icon || '📦');
    setEditType(cat.type || 'Expense');
    setEditIsDebtRepayment(isDebtRepaymentExpense(cat));
  };

  const handleToggleDebtRepayment = async (cat: ExpenseCategory) => {
    const nextVal = !isDebtRepaymentExpense(cat);
    const nextType = nextVal ? (cat.type === 'Transfer' ? 'Transfer' : 'Debt') : (cat.type === 'Debt' ? 'Expense' : cat.type);
    setLocalCategories(prev =>
      prev.map(c => (c.id === cat.id ? { ...c, isDebtRepayment: nextVal, type: nextType as any } : c))
    );
    try {
      await api.updateCategory(cat.id, { isDebtRepayment: nextVal, type: nextType });
      showToast(
        nextVal
          ? `"${cat.name}" marked as Loan/Debt Repayment (excluded from Daily Split)`
          : `"${cat.name}" set as regular Daily Expense`,
        'success'
      );
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to update category', 'error');
      api.getCategories().then(cats => setLocalCategories(cats)).catch(() => {});
    }
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editName.trim()) {
      showToast('Please enter a category name', 'error');
      return;
    }
    const targetId = editingId;
    const trimmedName = editName.trim();
    const targetIcon = editIcon || '📦';
    const targetIsDebt = editIsDebtRepayment;
    const targetType = targetIsDebt
      ? (editType === 'Transfer' ? 'Transfer' : 'Debt')
      : (editType === 'Debt' ? 'Expense' : (editType || 'Expense'));

    setIsSubmitting(true);
    try {
      // Optimistic update locally
      setLocalCategories(prev =>
        prev.map(c => (c.id === targetId ? { ...c, name: trimmedName, icon: targetIcon, type: targetType as any, isDebtRepayment: targetIsDebt } : c))
      );
      setEditingId(null);

      const res = await api.updateCategory(targetId, {
        name: trimmedName,
        icon: targetIcon,
        type: targetType,
        isDebtRepayment: targetIsDebt
      });

      if (res && (res as any).category) {
        setLocalCategories(prev =>
          prev.map(c => (c.id === targetId ? { ...c, ...(res as any).category } : c))
        );
      }
      showToast(`Category "${trimmedName}" updated!`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to update category', 'error');
      // Revert from server
      api.getCategories().then(cats => setLocalCategories(cats)).catch(() => {});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number, catName: string) => {
    if (!window.confirm(`Delete category "${catName}"?`)) return;
    setIsSubmitting(true);
    try {
      // Optimistic delete
      setLocalCategories(prev => prev.filter(c => c.id !== id));
      await api.deleteCategory(id);
      showToast(`Category "${catName}" removed!`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete category', 'error');
      api.getCategories().then(cats => setLocalCategories(cats)).catch(() => {});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast('Please enter a category name', 'error');
      return;
    }
    const trimmedName = newName.trim();
    const finalIcon = newIcon || '📦';
    const finalIsDebt = newIsDebtRepayment;
    const finalType = finalIsDebt
      ? (newType === 'Transfer' ? 'Transfer' : 'Debt')
      : (newType === 'Debt' ? 'Expense' : (newType || 'Expense'));

    setIsSubmitting(true);
    try {
      const created = await api.createCategory({
        name: trimmedName,
        icon: finalIcon,
        type: finalType,
        isDebtRepayment: finalIsDebt
      });

      if (created && created.id) {
        setLocalCategories(prev => [...prev.filter(c => c.id !== created.id), created]);
      } else {
        const fresh = await api.getCategories();
        if (fresh && fresh.length > 0) setLocalCategories(fresh);
      }

      setNewName('');
      setNewIsDebtRepayment(false);
      setNewType('Expense');
      setShowAddForm(false);
      showToast(`Category "${trimmedName}" created!`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to create category', 'error');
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
    if (!editingLoanCatId || !editLoanCatName.trim()) {
      showToast('Please enter a loan category name', 'error');
      return;
    }
    const targetId = editingLoanCatId;
    const trimmedName = editLoanCatName.trim();
    const targetIcon = editLoanCatIcon || '🏦';
    const targetDirection = editLoanCatDirection || 'BORROWED';

    setIsSubmitting(true);
    try {
      // Optimistic update locally
      setLocalLoanCategories(prev =>
        prev.map(c => (c.id === targetId ? { ...c, name: trimmedName, icon: targetIcon, direction: targetDirection } : c))
      );
      setEditingLoanCatId(null);

      const res = await api.updateLoanCategory(targetId, {
        name: trimmedName,
        icon: targetIcon,
        direction: targetDirection
      });

      if (res && (res as any).category) {
        setLocalLoanCategories(prev =>
          prev.map(c => (c.id === targetId ? { ...c, ...(res as any).category } : c))
        );
      }
      showToast(`Loan category "${trimmedName}" updated!`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to update loan category', 'error');
      api.getLoanCategories().then(lcs => setLocalLoanCategories(lcs)).catch(() => {});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteLoanCat = async (id: number, catName: string) => {
    if (!window.confirm(`Delete loan category "${catName}"?`)) return;
    setIsSubmitting(true);
    try {
      // Optimistic delete
      setLocalLoanCategories(prev => prev.filter(c => c.id !== id));
      await api.deleteLoanCategory(id);
      showToast(`Loan category "${catName}" removed!`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete loan category', 'error');
      api.getLoanCategories().then(lcs => setLocalLoanCategories(lcs)).catch(() => {});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateLoanCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLoanCatName.trim()) {
      showToast('Please enter a loan category name', 'error');
      return;
    }
    const trimmedName = newLoanCatName.trim();
    const finalIcon = newLoanCatIcon || '🏦';
    const finalDir = newLoanCatDirection || 'BORROWED';

    setIsSubmitting(true);
    try {
      const created = await api.createLoanCategory({
        name: trimmedName,
        icon: finalIcon,
        direction: finalDir
      });

      if (created && created.id) {
        setLocalLoanCategories(prev => [...prev.filter(c => c.id !== created.id), created]);
      } else {
        const fresh = await api.getLoanCategories();
        if (fresh && fresh.length > 0) setLocalLoanCategories(fresh);
      }

      setNewLoanCatName('');
      setShowAddLoanCatForm(false);
      showToast(`Loan category "${trimmedName}" created!`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to create loan category', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{
          maxWidth: '560px',
          maxHeight: 'min(92vh, 760px)',
          height: 'auto',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#0F172A',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.65)'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Dynamic Toast Feedback inside modal */}
        {toastMessage && (
          <div
            className={`px-3 py-2 rounded-2xl d-flex align-items-center gap-2 mb-2 flex-shrink-0 shadow-lg border animate-bounce ${
              toastMessage.type === 'success' ? 'bg-emerald-950 border-emerald-500 text-emerald-300' : 'bg-red-950 border-red-500 text-red-300'
            }`}
          >
            {toastMessage.type === 'success' ? (
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle size={16} className="text-red-400 shrink-0" />
            )}
            <span className="text-xs font-semibold">{toastMessage.text}</span>
          </div>
        )}

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-3 flex-shrink-0">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)',
                boxShadow: '0 4px 12px rgba(139, 92, 246, 0.35)'
              }}
            >
              {activeTab === 'expense' ? <Tag size={20} /> : <Landmark size={20} />}
            </div>
            <div>
              <h5 className="fw-bold mb-0 text-white" style={{ fontSize: '18px', lineHeight: '24px' }}>
                Manage Categories
              </h5>
              <span className="text-dim" style={{ fontSize: '13px', lineHeight: '18px' }}>
                Add, edit and organize expense &amp; debt classifications
              </span>
            </div>
          </div>
          <button
            type="button"
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer text-slate-400 hover:text-white"
            style={{ width: '40px', height: '40px', backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs: Expense Categories vs Loan Categories */}
        <div className="ios-segmented-control mb-3 flex-shrink-0" style={{ backgroundColor: 'rgba(255, 255, 255, 0.06)' }}>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'expense' ? 'active' : ''}`}
            onClick={() => setActiveTab('expense')}
          >
            <Tag size={14} />
            <span>Expense Categories ({localCategories.length})</span>
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'loan' ? 'active' : ''}`}
            onClick={() => setActiveTab('loan')}
          >
            <Landmark size={14} />
            <span>Loan Categories ({localLoanCategories.length})</span>
          </button>
        </div>

        {/* Scrollable Tab Body */}
        <div className="overflow-y-auto pe-1 flex-grow-1" style={{ paddingBottom: '16px', minHeight: 0 }}>
          {/* ================= TAB 1: EXPENSE CATEGORIES ================= */}
          {activeTab === 'expense' && (
            <>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <span className="text-dim fs-8">Daily Expense Classifications</span>
                {!showAddForm && (
                  <button
                    type="button"
                    className="btn btn-sm btn-success d-flex align-items-center gap-1.5 rounded-3 py-1.5 px-3 fs-8 fw-bold"
                    onClick={() => setShowAddForm(true)}
                  >
                    <Plus size={15} /> Add Category
                  </button>
                )}
              </div>

              {/* Add New Expense Category Form */}
              {showAddForm && (
                <form onSubmit={handleCreate} className="glass-card p-3 mb-3 border border-emerald-500/40 bg-slate-900/90 rounded-2xl">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <h6 className="fw-bold text-white mb-0 fs-7">Create New Expense Category</h6>
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-dim p-0"
                      onClick={() => setShowAddForm(false)}
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="d-flex gap-2 mb-3">
                    <input
                      type="text"
                      className="ios-input flex-grow-1"
                      style={{ height: '48px', borderRadius: '12px', fontSize: '15px', padding: '0 14px' }}
                      placeholder="e.g. Electricity, Gym, Groceries"
                      value={newName}
                      onChange={e => setNewName(e.target.value)}
                      autoFocus
                      required
                    />
                    <select
                      className="ios-date-picker"
                      style={{ width: '120px', height: '48px', borderRadius: '12px', fontSize: '14px', padding: '0 10px' }}
                      value={newType}
                      onChange={e => {
                        const val = e.target.value;
                        setNewType(val);
                        if (val === 'Debt') setNewIsDebtRepayment(true);
                        else if (val === 'Expense') setNewIsDebtRepayment(false);
                      }}
                    >
                      <option value="Expense">Expense</option>
                      <option value="Debt">Debt</option>
                      <option value="Transfer">Transfer</option>
                    </select>
                  </div>

                  {/* Loan / Debt Repayment Checkbox */}
                  <label
                    className="d-flex align-items-start gap-2.5 p-2.5 mb-3 rounded-xl border cursor-pointer transition"
                    style={{
                      backgroundColor: newIsDebtRepayment ? 'rgba(139, 92, 246, 0.14)' : 'rgba(255, 255, 255, 0.03)',
                      borderColor: newIsDebtRepayment ? 'rgba(139, 92, 246, 0.5)' : 'rgba(255, 255, 255, 0.1)'
                    }}
                  >
                    <input
                      type="checkbox"
                      className="form-check-input mt-0.5 flex-shrink-0"
                      style={{ width: '18px', height: '18px', accentColor: '#8B5CF6' }}
                      checked={newIsDebtRepayment}
                      onChange={e => {
                        const checked = e.target.checked;
                        setNewIsDebtRepayment(checked);
                        if (checked && newType === 'Expense') setNewType('Debt');
                        if (!checked && newType === 'Debt') setNewType('Expense');
                      }}
                    />
                    <div>
                      <div className="text-xs fw-bold text-white">Loan / Debt Repayment Category</div>
                      <div className="text-[11px]" style={{ color: '#94A3B8' }}>
                        Debits bank account &amp; shows in Loan Repayment graphs, excluded from Daily Spend Split
                      </div>
                    </div>
                  </label>

                  <div className="mb-3">
                    <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-1.5">Selected Icon: {newIcon}</label>
                    <div className="d-flex flex-wrap gap-1.5">
                      {popularEmojis.map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          className={`btn p-0 d-flex align-items-center justify-content-center cursor-pointer transition active:scale-90 ${
                            newIcon === emoji ? 'btn-success border-2 border-white' : 'btn-outline-secondary'
                          }`}
                          style={{ width: '38px', height: '38px', borderRadius: '10px', fontSize: '18px' }}
                          onClick={() => setNewIcon(emoji)}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="d-flex gap-2">
                    <button
                      type="submit"
                      className="btn btn-success fw-bold px-4 py-2 cursor-pointer transition active:scale-95 rounded-xl"
                      disabled={isSubmitting}
                    >
                      <Check size={16} className="me-1" /> {isSubmitting ? 'Creating...' : 'Create Category'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary px-3 py-2 cursor-pointer transition active:scale-95 rounded-xl"
                      onClick={() => setShowAddForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* List of Expense Categories */}
              <div className="d-flex flex-column gap-2" style={{ maxHeight: '420px', overflowY: 'auto' }}>
                {localCategories.map(cat => {
                  const isEditing = editingId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="p-3 rounded-2xl d-flex align-items-center justify-content-between border transition-all"
                      style={{
                        background: isEditing ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 255, 255, 0.03)',
                        borderColor: isEditing ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 255, 255, 0.08)'
                      }}
                    >
                      {isEditing ? (
                        <div className="w-100">
                          <div className="d-flex gap-2 mb-2">
                            <input
                              type="text"
                              className="ios-input flex-grow-1 fs-7"
                              style={{ height: '44px', borderRadius: '10px', fontSize: '15px' }}
                              value={editName}
                              onChange={e => setEditName(e.target.value)}
                              placeholder="Category name"
                              autoFocus
                            />
                            <select
                              className="ios-date-picker py-1 fs-8"
                              style={{ width: '115px', height: '44px', borderRadius: '10px' }}
                              value={editType}
                              onChange={e => {
                                const val = e.target.value;
                                setEditType(val);
                                if (val === 'Debt') setEditIsDebtRepayment(true);
                                else if (val === 'Expense') setEditIsDebtRepayment(false);
                              }}
                            >
                              <option value="Expense">Expense</option>
                              <option value="Debt">Debt</option>
                              <option value="Transfer">Transfer</option>
                            </select>
                          </div>

                          {/* Edit: Loan / Debt Repayment Checkbox */}
                          <label
                            className="d-flex align-items-start gap-2 p-2 mb-2 rounded-xl border cursor-pointer"
                            style={{
                              backgroundColor: editIsDebtRepayment ? 'rgba(139, 92, 246, 0.14)' : 'rgba(255, 255, 255, 0.03)',
                              borderColor: editIsDebtRepayment ? 'rgba(139, 92, 246, 0.5)' : 'rgba(255, 255, 255, 0.1)'
                            }}
                          >
                            <input
                              type="checkbox"
                              className="form-check-input mt-0.5 flex-shrink-0"
                              style={{ width: '17px', height: '17px', accentColor: '#8B5CF6' }}
                              checked={editIsDebtRepayment}
                              onChange={e => {
                                const checked = e.target.checked;
                                setEditIsDebtRepayment(checked);
                                if (checked && editType === 'Expense') setEditType('Debt');
                                if (!checked && editType === 'Debt') setEditType('Expense');
                              }}
                            />
                            <div>
                              <div className="text-xs fw-bold text-white">Loan / Debt Repayment</div>
                              <div className="text-[10px]" style={{ color: '#94A3B8' }}>
                                Exclude from Daily Split; debit bank &amp; show in Debt graphs
                              </div>
                            </div>
                          </label>

                          <div className="d-flex flex-wrap gap-1.5 mb-2.5">
                            {popularEmojis.map(emoji => (
                              <button
                                key={emoji}
                                type="button"
                                className={`btn btn-sm p-0 d-flex align-items-center justify-content-center ${
                                  editIcon === emoji ? 'btn-primary border border-white' : 'btn-outline-secondary'
                                }`}
                                style={{ width: '34px', height: '34px', borderRadius: '8px', fontSize: '16px' }}
                                onClick={() => setEditIcon(emoji)}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>

                          <div className="d-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-success py-1.5 px-3 fw-bold rounded-xl"
                              onClick={handleSaveEdit}
                              disabled={isSubmitting}
                            >
                              <Check size={14} className="me-1" /> {isSubmitting ? 'Saving...' : 'Save Changes'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary py-1.5 px-3 rounded-xl"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="d-flex align-items-center gap-3 min-w-0">
                            <span className="fs-3 flex-shrink-0">{cat.icon || '📦'}</span>
                            <div className="min-w-0">
                              <div className="fw-bold text-white fs-6 mb-0 text-truncate">{cat.name}</div>
                              <div className="d-flex flex-wrap align-items-center gap-1.5 mt-0.5">
                                <span
                                  className={`badge-soft py-0.5 px-2 d-inline-block ${
                                    cat.type === 'Debt'
                                      ? 'badge-soft-danger'
                                      : cat.type === 'Transfer'
                                      ? 'badge-soft-info'
                                      : 'badge-soft-success'
                                  }`}
                                  style={{ fontSize: '10px' }}
                                >
                                  {cat.type || 'Expense'}
                                </span>
                                {isDebtRepaymentExpense(cat) && (
                                  <span
                                    className="px-2 py-0.5 rounded-full fw-bold"
                                    style={{
                                      fontSize: '10px',
                                      backgroundColor: 'rgba(139, 92, 246, 0.2)',
                                      color: '#C4B5FD',
                                      border: '1px solid rgba(139, 92, 246, 0.35)'
                                    }}
                                  >
                                    🏦 Debt/EMI (No Daily Split)
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="d-flex align-items-center gap-2 flex-shrink-0">
                            <label
                              className="d-flex align-items-center gap-1.5 px-2 py-1 rounded-xl border cursor-pointer"
                              style={{
                                backgroundColor: isDebtRepaymentExpense(cat) ? 'rgba(139, 92, 246, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                                borderColor: isDebtRepaymentExpense(cat) ? 'rgba(139, 92, 246, 0.45)' : 'rgba(255, 255, 255, 0.1)',
                                fontSize: '11px',
                                color: isDebtRepaymentExpense(cat) ? '#DDD6FE' : '#94A3B8'
                              }}
                              title="Check if this category is for Loan/Debt repayment (excluded from Daily Split)"
                            >
                              <input
                                type="checkbox"
                                className="form-check-input m-0"
                                style={{ width: '15px', height: '15px', accentColor: '#8B5CF6', cursor: 'pointer' }}
                                checked={isDebtRepaymentExpense(cat)}
                                onChange={() => handleToggleDebtRepayment(cat)}
                              />
                              <span className="fw-semibold d-none d-sm-inline">Debt</span>
                            </label>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary p-2 rounded-xl text-slate-300 hover:text-white"
                              onClick={() => startEdit(cat)}
                              title="Edit category"
                              style={{ width: '36px', height: '36px' }}
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger p-2 rounded-xl text-red-400 hover:text-red-300"
                              onClick={() => handleDelete(cat.id, cat.name)}
                              title="Delete category"
                              style={{ width: '36px', height: '36px' }}
                            >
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
                <span className="text-dim fs-8">Loan &amp; Debt Facility Classifications</span>
                {!showAddLoanCatForm && (
                  <button
                    type="button"
                    className="btn btn-sm btn-success d-flex align-items-center gap-1.5 rounded-3 py-1.5 px-3 fs-8 fw-bold"
                    onClick={() => setShowAddLoanCatForm(true)}
                  >
                    <Plus size={15} /> Add Loan Type
                  </button>
                )}
              </div>

              {/* Add New Loan Category Form */}
              {showAddLoanCatForm && (
                <form onSubmit={handleCreateLoanCat} className="glass-card p-3 mb-3 border border-emerald-500/40 bg-slate-900/90 rounded-2xl">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <h6 className="fw-bold text-white mb-0 fs-7">Create New Loan Category</h6>
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-dim p-0"
                      onClick={() => setShowAddLoanCatForm(false)}
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="d-flex gap-2 mb-2">
                    <input
                      type="text"
                      className="ios-input flex-grow-1"
                      style={{ height: '48px', borderRadius: '12px', fontSize: '15px', padding: '0 14px' }}
                      placeholder="e.g. Business Loan, Chit Fund, Hand Loan"
                      value={newLoanCatName}
                      onChange={e => setNewLoanCatName(e.target.value)}
                      autoFocus
                      required
                    />
                    <select
                      className="ios-date-picker"
                      style={{ width: '135px', height: '48px', borderRadius: '12px', fontSize: '14px', padding: '0 10px' }}
                      value={newLoanCatDirection}
                      onChange={e => setNewLoanCatDirection(e.target.value as any)}
                    >
                      <option value="BORROWED">Debt (I Owe)</option>
                      <option value="LENT">Lent (I Gave)</option>
                      <option value="BOTH">Both</option>
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-1.5">Selected Icon: {newLoanCatIcon}</label>
                    <div className="d-flex flex-wrap gap-1.5">
                      {loanEmojis.map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          className={`btn p-0 d-flex align-items-center justify-content-center cursor-pointer transition active:scale-90 ${
                            newLoanCatIcon === emoji ? 'btn-success border-2 border-white' : 'btn-outline-secondary'
                          }`}
                          style={{ width: '38px', height: '38px', borderRadius: '10px', fontSize: '18px' }}
                          onClick={() => setNewLoanCatIcon(emoji)}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="d-flex gap-2">
                    <button
                      type="submit"
                      className="btn btn-success fw-bold px-4 py-2 cursor-pointer transition active:scale-95 rounded-xl"
                      disabled={isSubmitting}
                    >
                      <Check size={16} className="me-1" /> {isSubmitting ? 'Creating...' : 'Create Loan Type'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary px-3 py-2 cursor-pointer transition active:scale-95 rounded-xl"
                      onClick={() => setShowAddLoanCatForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* List of Loan Categories */}
              <div className="d-flex flex-column gap-2" style={{ maxHeight: '420px', overflowY: 'auto' }}>
                {localLoanCategories.map(lc => {
                  const isEditing = editingLoanCatId === lc.id;
                  return (
                    <div
                      key={lc.id}
                      className="p-3 rounded-2xl d-flex align-items-center justify-content-between border transition-all"
                      style={{
                        background: isEditing ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 255, 255, 0.03)',
                        borderColor: isEditing ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 255, 255, 0.08)'
                      }}
                    >
                      {isEditing ? (
                        <div className="w-100">
                          <div className="d-flex gap-2 mb-2">
                            <input
                              type="text"
                              className="ios-input flex-grow-1"
                              style={{ height: '44px', borderRadius: '10px', fontSize: '15px' }}
                              value={editLoanCatName}
                              onChange={e => setEditLoanCatName(e.target.value)}
                              placeholder="Loan category name"
                              autoFocus
                            />
                            <select
                              className="ios-date-picker py-1 fs-8"
                              style={{ width: '135px', height: '44px', borderRadius: '10px' }}
                              value={editLoanCatDirection}
                              onChange={e => setEditLoanCatDirection(e.target.value as any)}
                            >
                              <option value="BORROWED">Debt (I Owe)</option>
                              <option value="LENT">Lent (I Gave)</option>
                              <option value="BOTH">Both</option>
                            </select>
                          </div>

                          <div className="d-flex flex-wrap gap-1.5 mb-2.5">
                            {loanEmojis.map(emoji => (
                              <button
                                key={emoji}
                                type="button"
                                className={`btn btn-sm p-0 d-flex align-items-center justify-content-center ${
                                  editLoanCatIcon === emoji ? 'btn-primary border border-white' : 'btn-outline-secondary'
                                }`}
                                style={{ width: '34px', height: '34px', borderRadius: '8px', fontSize: '16px' }}
                                onClick={() => setEditLoanCatIcon(emoji)}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>

                          <div className="d-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-success py-1.5 px-3 fw-bold rounded-xl"
                              onClick={handleSaveLoanCatEdit}
                              disabled={isSubmitting}
                            >
                              <Check size={14} className="me-1" /> {isSubmitting ? 'Saving...' : 'Save Changes'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary py-1.5 px-3 rounded-xl"
                              onClick={() => setEditingLoanCatId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="d-flex align-items-center gap-3 min-w-0">
                            <span className="fs-3 flex-shrink-0">{lc.icon || '🏦'}</span>
                            <div className="min-w-0">
                              <div className="fw-bold text-white fs-6 mb-0 text-truncate">{lc.name}</div>
                              <span
                                className={`badge-soft py-0.5 px-2 mt-0.5 d-inline-block ${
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

                          <div className="d-flex align-items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary p-2 rounded-xl text-slate-300 hover:text-white"
                              onClick={() => startLoanCatEdit(lc)}
                              title="Edit loan category"
                              style={{ width: '36px', height: '36px' }}
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger p-2 rounded-xl text-red-400 hover:text-red-300"
                              onClick={() => handleDeleteLoanCat(lc.id, lc.name)}
                              title="Delete loan category"
                              style={{ width: '36px', height: '36px' }}
                            >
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
