"use client";

import { useEffect, useRef, type ReactNode } from "react";
import u from "./ui.module.css";

/** Native modal: focus trap, Escape and backdrop come from the browser. */
export function Dialog({
  open,
  onClose,
  label,
  className = u.dialog,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && children}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  yes,
  no,
  danger,
  onYes,
  onClose,
}: {
  open: boolean;
  title: string;
  body: string;
  yes: string;
  no: string;
  danger?: boolean;
  onYes: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} label={title}>
      <h2>{title}</h2>
      <p>{body}</p>
      <div className={u.actions}>
        <button type="button" className={u.btn} onClick={onClose}>
          {no}
        </button>
        <button
          type="button"
          className={u.btn}
          data-kind={danger ? "danger" : "primary"}
          onClick={() => {
            onClose();
            onYes();
          }}
        >
          {yes}
        </button>
      </div>
    </Dialog>
  );
}
