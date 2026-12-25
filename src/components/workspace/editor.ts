import type { Bill, BillResult } from "@/lib/calculator/types";
import type { Dict } from "@/lib/i18n";

/** `removed` names what a deletion took away, so the workspace can offer to undo it. */
export type Update = (change: (bill: Bill) => Bill, removed?: string) => void;

/** Every editor is a plain function of the bill, which lets the guide run them on demo bills. */
export interface EditorProps {
  bill: Bill;
  result: BillResult;
  t: Dict;
  update: Update;
}
