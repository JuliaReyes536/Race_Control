import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

type Props = {
  title: string;
  description: string;
  context?: string;
  confirmLabel: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  title,
  description,
  context,
  confirmLabel,
  danger = false,
  onCancel,
  onConfirm
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;

    el.showModal();
    cancel.current?.focus();

    return () => {
      el.close();
      previous?.focus();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialog}
      className={`race-confirm ${
        danger ? 'race-confirm-danger' : ''
      }`}
      aria-labelledby="race-confirm-title"
      aria-describedby="race-confirm-description"
      onCancel={e => {
        e.preventDefault();
        onCancel();
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="race-confirm-body">

        <button
          type="button"
          className="race-confirm-close"
          aria-label="Cerrar"
          onClick={onCancel}
        >
          ×
        </button>

        <div className="race-confirm-icon" aria-hidden="true">
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {danger ? (
              <>
                <path d="M12 8v5m0 4h.01" />
                <path d="M10.3 3.8 2.5 18a2 2 0 0 0 1.8 3h15.4a2 2 0 0 0 1.8-3L13.7 3.8a2 2 0 0 0-3.4 0Z" />
              </>
            ) : (
              <path d="M5 21V3m0 1c5-5 9 5 15 0v11c-6 5-10-5-15 0" />
            )}
          </svg>
        </div>

        <span className="race-confirm-kicker">
          UTXJ / RACE CONTROL
        </span>

        <h2 id="race-confirm-title">{title}</h2>

        <p id="race-confirm-description">
          {description}
        </p>

        {context && (
          <div className="race-confirm-context">
            {context}
          </div>
        )}

        <div className="race-confirm-actions">
          <button
            ref={cancel}
            type="button"
            className="race-confirm-cancel"
            onClick={onCancel}
          >
            Cancelar
          </button>

          <button
            type="button"
            className="race-confirm-accept"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>

      </div>
    </dialog>,
    document.body
  );
}