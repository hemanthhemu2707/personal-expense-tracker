import { useEffect, useRef, useState } from 'react';

/**
 * Native Bottom-Sheet Gesture & Keyboard Dismiss Hook
 * - Pressing Escape closes the active sheet
 * - Swiping down on the sheet grab handle / header drags & dismisses naturally
 */
export function useSheetDismiss(isOpen: boolean, onClose: () => void) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setDragY(0);
      setIsDragging(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    startYRef.current = e.touches[0].clientY;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null || e.touches.length !== 1) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) {
      setDragY(delta);
    }
  };

  const handleTouchEnd = () => {
    if (startYRef.current === null) return;
    if (dragY > 85) {
      setDragY(0);
      setIsDragging(false);
      startYRef.current = null;
      onClose();
      return;
    }
    setDragY(0);
    setIsDragging(false);
    startYRef.current = null;
  };

  return {
    dragY,
    isDragging,
    handleTouchProps: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd
    }
  };
}
