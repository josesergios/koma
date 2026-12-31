import { useEffect, useRef } from 'react';

interface ModalEntry {
  id: string;
  close: () => void;
}

const modalStack: ModalEntry[] = [];
let hasHistoryEntry = false;
let ignoringNextPop = false;
let listenerAttached = false;

function handleGlobalPopState() {
  if (ignoringNextPop) {
    ignoringNextPop = false;
    return;
  }

  hasHistoryEntry = false;
  const top = modalStack.pop();
  if (top) {
    top.close();
  }

  // If another modal is still open underneath, keep a history guard for the next Back press
  if (modalStack.length > 0 && typeof window !== 'undefined') {
    window.history.pushState({ ...(window.history.state ?? {}), komaModal: true }, '');
    hasHistoryEntry = true;
  }
}

function ensureListener() {
  if (listenerAttached || typeof window === 'undefined') return;
  window.addEventListener('popstate', handleGlobalPopState);
  listenerAttached = true;
}

/**
 * Integrates modal open/close state with a single shared browser history guard
 * so pressing Android Back closes the active modal, while transitioning directly
 * from one modal to another (e.g. Details -> Edit) never triggers a race condition.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    ensureListener();

    const id = `koma-modal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    modalStack.push({ id, close: () => onCloseRef.current() });

    if (!hasHistoryEntry) {
      window.history.pushState({ ...(window.history.state ?? {}), komaModal: true }, '');
      hasHistoryEntry = true;
    }

    return () => {
      const idx = modalStack.findIndex((m) => m.id === id);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }

      // Defer history cleanup so Modal A -> Modal B transitions keep the guard without firing popstate
      window.setTimeout(() => {
        if (modalStack.length === 0 && hasHistoryEntry) {
          hasHistoryEntry = false;
          if (window.history.state?.komaModal) {
            ignoringNextPop = true;
            window.history.back();
          }
        }
      }, 0);
    };
  }, [isOpen]);
}
