import React, { useState } from 'react';
import { ExpenseCategory } from '@expense-tracker/shared';
import { api } from '../../services/api';
import { X, Plus, Edit2, Trash2, Check, Sparkles, Tag } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  onRefresh: () => void;
}

export const CategoryManageModal: React.FC<Props> = ({
  isOpen,
  onClose,
  categories,
  onRefresh
}) => {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('📦');
  const [editType, setEditType] = useState('Expense');

  // New category form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🛍️');
  const [newType, setNewType] = useState('Expense');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const popularEmojis = ['🍔', '☕', '⛽', '🚗', '🏠', '🛍️', '🏥', '📱', '🎬', '👤', '💳', '💰', '🤝', '✈️', '🎮', '🏋️', '📚', '📦'];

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
    if (!window.confirm('Delete or deactivate this category?')) return;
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

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div className="ios-modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="ios-grab-handle" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-4 bg-purple bg-opacity-20 text-purple">
              <Tag size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">Manage Categories</h5>
              <span className="text-dim fs-8">Customize icons, names & classifications</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {/* Add Category Toggle Button */}
        {!showAddForm ? (
          <button
            className="btn btn-sm btn-outline-light w-100 py-2 rounded-4 mb-3 d-flex align-items-center justify-content-center gap-2 fw-bold"
            onClick={() => setShowAddForm(true)}
          >
            <Plus size={16} /> Add Custom Category
          </button>
        ) : (
          /* Add Category Form */
          <form onSubmit={handleCreate} className="glass-card p-3 mb-3 border-emerald">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="fs-8 fw-bold text-uppercase text-emerald">New Category</span>
              <button
                type="button"
                className="btn btn-sm btn-link text-dim p-0"
                onClick={() => setShowAddForm(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="row g-2 mb-2">
              <div className="col-8">
                <input
                  type="text"
                  className="ios-date-picker"
                  placeholder="Category Name"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="col-4">
                <select
                  className="ios-date-picker"
                  value={newType}
                  onChange={e => setNewType(e.target.value)}
                >
                  <option value="Expense">Expense</option>
                  <option value="Debt">Debt</option>
                  <option value="Transfer">Transfer</option>
                </select>
              </div>
            </div>

            {/* Quick Emoji Picker */}
            <div className="d-flex flex-wrap gap-1 mb-3">
              {popularEmojis.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  className={`btn btn-sm p-1 fs-5 ${newIcon === emoji ? 'bg-success rounded-3' : ''}`}
                  onClick={() => setNewIcon(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="btn btn-success btn-sm w-100 py-2 fw-bold rounded-3"
              disabled={isSubmitting}
            >
              Save New Category ({newIcon} {newName || 'Name'})
            </button>
          </form>
        )}

        {/* Existing Categories List */}
        <div className="d-flex flex-column gap-2 overflow-y-auto" style={{ maxHeight: '380px' }}>
          {categories.map(cat => {
            const isEditing = editingId === cat.id;

            return (
              <div
                key={cat.id}
                className="p-3 rounded-4 glass-card d-flex align-items-center justify-content-between gap-2"
                style={{ background: 'rgba(255, 255, 255, 0.04)' }}
              >
                {isEditing ? (
                  <div className="w-100">
                    <div className="d-flex gap-2 mb-2">
                      <input
                        type="text"
                        className="ios-date-picker py-1 fs-7"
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
                      <button
                        className="btn btn-sm btn-success py-1 px-3 fw-bold rounded-3"
                        onClick={handleSaveEdit}
                        disabled={isSubmitting}
                      >
                        <Check size={14} className="me-1" /> Save
                      </button>
                      <button
                        className="btn btn-sm btn-outline-secondary py-1 px-3 rounded-3"
                        onClick={() => setEditingId(null)}
                      >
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
                      <button
                        className="btn btn-sm btn-link text-dim text-hover-white p-1"
                        onClick={() => startEdit(cat)}
                        title="Edit category"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        className="btn btn-sm btn-link text-dim text-hover-danger p-1"
                        onClick={() => handleDelete(cat.id)}
                        title="Delete category"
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
      </div>
    </div>
  );
};
