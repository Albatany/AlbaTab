"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import u from "./ui.module.css";

/** How long a dialog takes to leave, see ui.module.css. */
const LEAVING = 200;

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
  /** The content stays until the dialog is out of sight, and starts afresh the next time. */
  const [filled, setFilled] = useState(open);
  if (open && !filled) setFilled(true);

  useEffect(() => {
    const dialog = ref.current!;
    dialog.toggleAttribute("data-leaving", !open && dialog.open);
    if (open && !dialog.open) dialog.showModal();
    if (open) return;
    // Not every browser can animate a dialog that is closed already, so it closes once it is gone.
    const timer = setTimeout(() => {
      dialog.close();
      setFilled(false);
    }, LEAVING);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onClose={(event) => {
        // The browser reports this a little late. By then somebody may have opened it again.
        if (!event.currentTarget.open) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {filled && children}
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
