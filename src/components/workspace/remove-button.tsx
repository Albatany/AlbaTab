import { X } from "lucide-react";
import u from "@/components/ui/ui.module.css";
import { keepFocus } from "./focus";

/** Deletes the row it sits in. */
export function RemoveButton({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      className={u.icon}
      aria-label={label}
      onClick={(event) => keepFocus(event.currentTarget, onRemove)}
    >
      <X size={18} />
    </button>
  );
}
