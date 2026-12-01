import React from 'react';
import { createPortal } from 'react-dom';
import { useSheetDismiss } from '../../hooks/useSheetDismiss';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  zIndex?: number;
  desktopMaxWidth?: string;
  children: React.ReactNode;
}

/**
 * Reusable Native Mobile Bottom-Sheet Container
 * Renders via Portal onto document.body so it sits cleanly above sticky headers
 * and floating docks, supports swipe-down on the grab handle, and Escape dismiss.
 */
export const MobileBottomSheet: React.FC<Props> = ({
  isOpen,
  onClose,
  zIndex = 9990,
  desktopMaxWidth = '560px',
  children
}) => {
  const { dragY, isDragging, handleTouchProps } = useSheetDismiss(isOpen, onClose);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="ios-modal-backdrop"
      style={{ zIndex }}
      onClick={onClose}
    >
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{
          ['--sheet-desktop-max-w' as any]: desktopMaxWidth,
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: isDragging ? 'none' : undefined
        }}
        onClick={e => e.stopPropagation()}
      >
        <div {...handleTouchProps} className="flex-shrink-0 pb-1" style={{ cursor: 'grab' }}>
          <div className="ios-grab-handle" style={{ marginBottom: '10px' }} />
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
};
