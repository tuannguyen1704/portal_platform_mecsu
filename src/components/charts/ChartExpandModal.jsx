import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Popup phóng to biểu đồ — dùng cùng data/props từ Overview (theo datebox).
 */
export default function ChartExpandModal({
  open,
  onClose,
  title,
  children,
  /** When false, Escape does not close (e.g. nested dialog handles it first). */
  closeOnEscape = true,
}) {
  useEffect(() => {
    if (!open || !closeOnEscape) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, closeOnEscape]);

  if (!open) return null;

  return createPortal(
    <div
      className="chart-expand-modal-overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="chart-expand-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chart-expand-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="chart-expand-modal__header">
          <h2 id="chart-expand-modal-title">{title}</h2>
          <button
            type="button"
            className="chart-expand-modal__close"
            onClick={onClose}
            aria-label="Đóng"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="chart-expand-modal__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
