import { useEffect, useRef } from 'react';

/**
 * Integrates modal open/close state with the browser history stack so pressing
 * the Android Back button closes the active modal instead of leaving the PWA.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const modalId = `koma-modal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let closedByPopState = false;

    window.history.pushState({ ...(window.history.state ?? {}), komaModalId: modalId }, '');

    const handlePopState = () => {
      closedByPopState = true;
      onCloseRef.current();
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (!closedByPopState && window.history.state?.komaModalId === modalId) {
        window.history.back();
      }
    };
  }, [isOpen]);
}
