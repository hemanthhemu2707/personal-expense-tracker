import React from 'react';
import { Trash2, AlertTriangle, X, Check } from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface ItemDetail {
  label: string;
  value: string;
  isAmount?: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  description?: string;
  details?: ItemDetail[];
  isDeleting?: boolean;
}

export const DeleteConfirmModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Delete Transaction',
  description = 'Are you sure you want to permanently delete this transaction? This action will reverse any account deductions.',
  details = [],
  isDeleting = false
}) => {
  if (!isOpen) return null;

  const handleConfirm = () => {
    haptics.warning();
    onConfirm();
  };

  const handleCancel = () => {
    haptics.light();
    onClose();
  };

  return (
    <div className="ios-modal-backdrop" onClick={handleCancel} style={{ zIndex: 100000 }}>
      <div
        className="ios-modal-content p-3.5 rounded-4 shadow-2xl animate-scaleUp text-start"
        style={{
          maxWidth: '420px',
          width: '92%',
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid rgba(239, 68, 68, 0.35)',
          backdropFilter: 'blur(25px)'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Grab handle for mobile */}
        <div className="ios-grab-handle mb-2 d-md-none" />

        <div className="d-flex align-items-center justify-content-between mb-3">
          <div className="d-flex align-items-center gap-2.5">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)',
                boxShadow: '0 4px 14px rgba(239, 68, 68, 0.4)'
              }}
            >
              <Trash2 size={18} />
            </div>
            <div>
              <h6 className="text-white fw-bold mb-0 fs-6">{title}</h6>
              <span className="text-dim fs-9">Permanent ledger update</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-link text-dim p-1"
            onClick={handleCancel}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-dim fs-8 mb-3" style={{ lineHeight: 1.45 }}>
          {description}
        </p>

        {/* Item Details Box */}
        {details.length > 0 && (
          <div
            className="p-2.5 mb-3 rounded-3"
            style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
          >
            {details.map((item, idx) => (
              <div
                key={idx}
                className={`d-flex justify-content-between align-items-center py-1 fs-8 ${
                  idx < details.length - 1 ? 'border-bottom border-white border-opacity-5' : ''
                }`}
              >
                <span className="text-dim">{item.label}</span>
                <span
                  className={`${
                    item.isAmount ? 'mono-font fw-bold text-danger fs-7' : 'text-white fw-medium'
                  }`}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Action Buttons */}
        <div className="d-flex gap-2 pt-1">
          <button
            type="button"
            className="btn btn-outline-secondary py-2 px-3 rounded-3 fs-8 flex-fill fw-semibold text-light"
            onClick={handleCancel}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger py-2 px-3 rounded-3 fs-8 flex-fill fw-bold d-flex align-items-center justify-content-center gap-1.5 shadow-sm"
            onClick={handleConfirm}
            disabled={isDeleting}
            style={{
              background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
              border: 'none',
              boxShadow: '0 4px 14px rgba(239, 68, 68, 0.35)'
            }}
          >
            <Trash2 size={14} />
            <span>{isDeleting ? 'Deleting...' : 'Delete Transaction'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
